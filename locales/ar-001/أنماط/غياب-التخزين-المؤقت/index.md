---
title: غياب التخزين المؤقت
slug: غياب-التخزين-المؤقت
category: anti-patterns
kind: anti-pattern
summary: جلب البيانات نفسها نادرة التغير من مصدرها في كل طلب بدلًا من إبقاء نسخة قريبة من مكان استخدامها.
aliases:
  - غياب التخزين المؤقت
  - الذاكرة المؤقتة المفقودة
  - الذهاب إلى المصدر دائمًا
  - No Caching
  - Missing Cache
  - Always Go to the Source
tags:
  - performance
  - caching
  - cloud
  - scalability
related:
  - التخزين-المؤقت-الجانبي
  - التخزين-المؤقت-بالقراءة-عبره
  - التخزين-المؤقت-بالكتابة-عبره
  - التذكّر
  - دمج-الطلبات
  - قاعدة-البيانات-المشغولة
  - الطلب-الشرطي
  - استضافة-المحتوى-الثابت
---
# غياب التخزين المؤقت

## ملخص

غياب التخزين المؤقت ما يحدث حين يسترد تطبيق البيانات نفسها من قاعدة بيانات، أو خدمة بعيدة، أو قرص مرارًا وتكرارًا، رغم أن البيانات نادرًا ما تتغير وكان التطبيق يستطيع الاحتفاظ بنسخة. يدفع كل طلب الكلفة الكاملة لرحلة الذهاب والإياب، ويمتص مخزن البيانات حملًا لا يضيف شيئًا جديدًا. والإصلاح عادةً [ذاكرة مؤقتة](https://en.wikipedia.org/wiki/Cache_(computing)) بانتهاء صلاحية معقول، لكن النمط المضاد يستحق اسمه الخاص لأنه شائع جدًا وسهل التفويت جدًا: الكود صحيح، والاستعلامات سريعة منفردة، والمشكلة لا تظهر إلا في المجموع.

## أسماء أخرى

يسميه كتالوج أنماط الأداء المضادة في Azure من Microsoft باسم No Caching. وفي مراجعة الكود ستسمع «نضرب قاعدة البيانات في كل تحميل صفحة» أو «نستدعي خدمة التسعير لكل بند».

## الأعراض

- **يهيمن الاستعلام نفسه على إحصاءات قاعدة البيانات.** يمثل استعلام أو اثنان بمعاملات حصة كبيرة من عمليات التنفيذ، ويعيدان دائمًا تقريبًا نتائج متطابقة.
- **تتبع حركة القراءة إلى تبعية حركة الطلبات واحدًا لواحد.** ضاعف مشاهدات الصفحات فيتضاعف حمل خدمة المنتجات، رغم أن الكتالوج يتغير مرة في اليوم.
- **أرضيات زمن استجابة لا تتحسن أبدًا.** يحمل كل طلب كلفة رحلة ذهاب وإياب شبكية واحدة على الأقل لجلب بيانات رأتها الخدمة قبل ثانية.
- **أخطاء خنق أو حصص من طرف ثالث.** تبلغ الاستدعاءات إلى واجهة برمجية محدودة المعدل (أسعار الصرف، والترميز الجغرافي، وأعلام الميزات) حدودها تحت الحمل.
- **تتوسع التكاليف مع الحركة في أماكن مفاجئة.** تفوترك قواعد البيانات والواجهات البرمجية بالدفع لكل طلب على قراءة السجل نفسه آلاف المرات.
- **التبعيات المتذبذبة تُسقطك.** حين يكون المصدر بطيئًا، يكون كل طلب بطيئًا، لأنه لا نسخة محلية للرجوع إليها.

## الأسباب

- **الصحة أولًا، ثم لا شيء.** تجلب النسخة الأولى بيانات طازجة لأن ذلك صحيح بوضوح. ويُخطط للتخزين المؤقت لاحقًا ولا يحدث أبدًا.
- **الخوف من البيانات القديمة.** تتجنب الفرق التخزين المؤقت لأن الإبطال صعب، النكتة المنسوبة إلى Phil Karlton التي يسجلها Martin Fowler: «There are only two hard things in Computer Science: cache invalidation and naming things» (لا يوجد في علوم الحاسوب إلا أمران صعبان: إبطال الذاكرة المؤقتة وتسمية الأشياء). والنتيجة لا ذاكرة مؤقتة إطلاقًا، حتى لبيانات يمكن أن تكون قديمة بدقائق بأمان.
- **تكرار مخفي.** دالة مساعدة عميقة في رسم الاستدعاءات تحمّل قواعد الضرائب؛ وتُستدعى مرة لكل بند، فطلب من 40 سطرًا يحمّلها 40 مرة.
- **الخدمات عديمة الحالة مأخوذة حرفيًا.** تُقرأ «خدماتنا عديمة الحالة» على أنها «لا يجوز لخدماتنا حمل أي بيانات»، بينما تعني فقط أنه يجب ألا تحمل بيانات لا يمكن إعادة بنائها.
- **ترويسات تخزين HTTP المؤقت مفقودة.** تفتقر الاستجابات إلى `Cache-Control` أو المدققات مثل `ETag`، فلا تستطيع المتصفحات، والوكلاء، وشبكات توصيل المحتوى المساعدة.

## العواقب

- **سعة مهدرة على مخزن البيانات.** تصرف قاعدة البيانات أو الخدمة السابقة معظم جهدها في إجابة أسئلة أجابتها من قبل. وهذا سبب متكرر لـ[قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/).
- **زمن استجابة أعلى للمستخدمين.** ينتظر كل طلب أبطأ قفزة لبيانات يمكن قراءتها من الذاكرة في ميكروثوانٍ.
- **قابلية توسع ضعيفة.** إضافة نسخ تطبيق تنقل الاختناق إلى المخزن المشترك، الذي كثيرًا ما يكون أصعب مكون للتوسيع.
- **مرونة منخفضة.** دون نسخة محلية، يصبح انقطاع قصير للمصدر انقطاعًا لكل ميزة تقرأ منه.
- **تكاليف أعلى.** سعة قاعدة بيانات أكثر، وحصة واجهات برمجية أكثر، وعرض نطاق خروج أكثر مما يحتاجه عبء العمل.

## مثال

تعرض واجهة متجر صفحات المنتجات. تُظهر كل صفحة المنتج، وسعره بعملة العميل، وقائمة خيارات الشحن. والكود نظيف وصحيح، ويجلب كل شيء من المصدر في كل مرة.

```typescript
interface Product {
  sku: string;
  name: string;
  description: string;
  basePriceCents: number;
}

interface ProductPage {
  product: Product;
  displayPrice: string;
  shippingOptions: string[];
}

declare const catalogDb: { findProduct(sku: string): Promise<Product | undefined> };
declare const fxService: { rate(from: string, to: string): Promise<number> };
declare const shippingDb: { optionsForCountry(country: string): Promise<string[]> };

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const product = await catalogDb.findProduct(sku);          // changes a few times a day
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const rate = await fxService.rate("USD", currency);         // third-party API, changes hourly, rate-limited
  const shippingOptions = await shippingDb.optionsForCountry(country); // changes a few times a year
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}
```

أثناء عرض ترويجي، تتحول 5,000 مشاهدة صفحة في الثانية إلى 15,000 قراءة من مخزن البيانات في الثانية. ويسمح مزوّد أسعار الصرف بـ100 استدعاء في الدقيقة؛ فتتجاوز الخدمة ذلك في الثانية الأولى وتبدأ بإفشال كل صفحة. وجدول الشحن، الذي تغير آخر مرة في مارس، يُقرأ 5,000 مرة في الثانية.

## الحل بعد إعادة الهيكلة

خزّن كل قطعة بيانات مؤقتًا وفق تكرار تغيرها ومدى القِدم المسموح لها. والنمط الشائع [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): ابحث في الذاكرة المؤقتة، وعند الإخفاق، حمّل من المصدر وخزّن النتيجة بمدة صلاحية (TTL). وتدمج الذاكرة المؤقتة أدناه أيضًا الإخفاقات المتزامنة للمفتاح نفسه، فلا يرسل مدخل شائع تنتهي صلاحيته دفعة من الطلبات المتطابقة إلى المصدر، وتضيف قليلًا من الارتعاش العشوائي إلى مدد الصلاحية حتى لا تنتهي المدخلات المحمّلة معًا معًا.

```typescript
interface Entry<V> {
  value: V;
  expiresAt: number;
}

export class TtlCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V>>();

  constructor(
    private readonly maxEntries: number,
    private readonly now: () => number = Date.now,
  ) {}

  async getOrLoad(key: string, ttlMs: number, load: () => Promise<V>): Promise<V> {
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) {
      // Refresh recency for least-recently-used eviction.
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.value;
    }
    const pending = this.inFlight.get(key);
    if (pending) return pending; // coalesce concurrent misses

    const promise = load()
      .then((value) => {
        const jitter = ttlMs * 0.1 * Math.random();
        this.entries.set(key, { value, expiresAt: this.now() + ttlMs - jitter });
        this.evictIfNeeded();
        return value;
      })
      .finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, promise);
    return promise;
  }

  invalidate(key: string): void {
    this.entries.delete(key);
  }

  private evictIfNeeded(): void {
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

يختار عارض الصفحة الآن مدة صلاحية لكل نوع بيانات، ويخزن نتائج «غير موجود» مؤقتًا لفترة وجيزة حتى لا تستطيع طلبات SKU غير الموجودة تجاوز الذاكرة المؤقتة.

```typescript
const products = new TtlCache<Product | null>(50_000);
const fxRates = new TtlCache<number>(500);
const shipping = new TtlCache<string[]>(300);

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const [product, rate, shippingOptions] = await Promise.all([
    products.getOrLoad(`product:${sku}`, 5 * 60_000, async () => (await catalogDb.findProduct(sku)) ?? null),
    fxRates.getOrLoad(`fx:USD:${currency}`, 15 * 60_000, () => fxService.rate("USD", currency)),
    shipping.getOrLoad(`shipping:${country}`, 60 * 60_000, () => shippingDb.optionsForCountry(country)),
  ]);
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}

// When the catalog team edits a product, the admin service publishes an event.
export function onProductUpdated(sku: string): void {
  products.invalidate(`product:${sku}`);
}
```

مع مدة صلاحية خمس دقائق للمنتجات، ترى قاعدة بيانات الكتالوج قراءة واحدة على الأكثر لكل SKU لكل نسخة كل خمس دقائق، بدلًا من واحدة لكل مشاهدة صفحة. وتُجلب أسعار الصرف نحو أربع مرات في الساعة لكل عملة لكل نسخة، أقل بكثير من حد المزوّد. والإصلاح يتركب أيضًا: يمكن أن تحمل الاستجابات نفسها `Cache-Control: public, max-age=60` فتمتص شبكة توصيل محتوى كثيرًا من الحركة قبل أن تبلغ خدمتك.

اختيار ما يُخزن مؤقتًا وكيف:

- **ابدأ من معدل تغير البيانات وتحمّلها للقِدم.** البيانات المرجعية (الدول، وجداول الضرائب، وأعلام الميزات) تتحمل دقائق أو ساعات. والأسعار قد تتحمل ثوانٍ. وأعداد المخزون على مسار الدفع قد لا تتحمل شيئًا.
- **اختر الطبقة الصحيحة.** الذاكرة المؤقتة داخل العملية الأسرع لكنها مكررة لكل نسخة وتضيع عند إعادة التشغيل. والذاكرة المؤقتة الموزعة المشتركة تخدم كل النسخ باتساق لكنها تضيف قفزة شبكية. وتستخدم أنظمة كثيرة كلتيهما، بمدة صلاحية محلية قصيرة أمام مشتركة أطول.
- **حُدّ الذاكرة المؤقتة.** `Map` غير محدودة تسرب ذاكرة بنوايا حسنة. واضبط حجمًا أقصى وسياسة طرد.
- **خطط لتعطل الذاكرة المؤقتة.** عاملها تحسينًا: عند أخطائها، ارجع إلى المصدر، محميًا بمهلة وتزامن محدود.
- **انتبه للتدافع.** دمج التحميلات المتزامنة (انظر [دمج الطلبات](../دمج-الطلبات/)) وانتهاء الصلاحية المرتعش يمنعان انتهاء مفتاح شائع من إغراق المصدر.
- **قِس معدل الإصابة.** ذاكرة مؤقتة بمعدل إصابة 20 بالمئة تكلف ذاكرة وتعقيدًا لفائدة قليلة؛ اضبط المفاتيح أو مدة الصلاحية، أو أزلها.
- **استخدم دلالات HTTP عند الحافة.** `Cache-Control`، و`ETag`، ومعالجة [الطلب الشرطي](../الطلب-الشرطي/) تتيح للمتصفحات والوكلاء التخزين المؤقت نيابةً عنك، كما يصفه RFC 9111.

## متى تستخدمه

تخطي الذاكرة المؤقتة الخيار الصحيح في عدة مواقف:

- **يجب قراءة البيانات طازجة من أجل الصحة.** أرصدة الحسابات أثناء تحويل، أو المخزون لحظة الحجز، أو قرارات التفويض بعد سحب صلاحية.
- **يُقرأ كل عنصر مرة واحدة.** المهام الدفعية التي تتدفق عبر مجموعة بيانات، أو الاستعلامات الفريدة لكل مستخدم بلا تكرار، لا تكسب شيئًا من ذاكرة مؤقتة.
- **المصدر سريع وقريب أصلًا.** القراءة من بنية بيانات داخل العملية أو قاعدة بيانات مضمنة محلية تترك القليل للتوفير.
- **حركة منخفضة.** إن كان استعلام يعمل بضع مرات في الدقيقة، فقد تفوق الكلفة التشغيلية لذاكرة مؤقتة الفائدة.
- **البيانات شديدة الحساسية.** نسخ الأسرار أو البيانات الشخصية إلى أماكن أكثر يوسّع سطح الهجوم؛ وأحيانًا تكون القراءة من المصدر المحمي في كل مرة التصميم الأكثر أمانًا.

## متى لا تستخدمه

- **حين تُقرأ البيانات نفسها أكثر بكثير مما تتغير.** الكتالوجات، والإعدادات، والبيانات المرجعية، والأجزاء المعروضة مرشحات مثالية.
- **حين يكون لتبعية حدود معدل أو تكاليف لكل استدعاء.** خزّن استجابات الأطراف الثالثة مؤقتًا ضمن شروط المزوّد.
- **حين يكون المصدر اختناق التوسع.** التخزين المؤقت كثيرًا ما يكون أرخص طريقة لتقليل حمل قاعدة البيانات.
- **حين تحتاج مرونة أمام انقطاعات المصدر القصيرة.** تستطيع الذاكرة المؤقتة تقديم بيانات قديمة قليلًا بينما يتعافى المصدر، شكل من [التدهور الرشيق](../التدهور-الرشيق/).

## أنماط ذات صلة

- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): الإصلاح الأشيع؛ يدير التطبيق التحميل وانتهاء الصلاحية.
- [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/) و[التخزين المؤقت بالكتابة عبره](../التخزين-المؤقت-بالكتابة-عبره/): متغيرات تحمّل فيها طبقة الذاكرة المؤقتة نفسها من المصدر أو تكتب إليه.
- [التذكّر](../التذكّر/): تخزين نتائج الدوال النقية مؤقتًا داخل العملية، أصغر أشكال الإصلاح نطاقًا.
- [دمج الطلبات](../دمج-الطلبات/): يدمج الطلبات المتزامنة المتطابقة، مانعًا التدافع عند إخفاقات الذاكرة المؤقتة.
- [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/): عاقبة متكررة لعدم وجود ذاكرة مؤقتة أمام قاعدة البيانات.
- [الطلب الشرطي](../الطلب-الشرطي/): مدققات HTTP تتيح للعملاء إعادة استخدام الاستجابات المخزنة مؤقتًا بأمان.
- [استضافة المحتوى الثابت](../استضافة-المحتوى-الثابت/): تقديم الأصول غير المتغيرة من التخزين وشبكة توصيل محتوى بدلًا من التطبيق.
- [التخزين المؤقت الدلالي](../التخزين-المؤقت-الدلالي/): ذاكرة مؤقتة متخصصة لاستجابات نماذج اللغة الكبيرة مفتاحها المعنى لا النص الحرفي.

## المراجع وقراءات إضافية

- Microsoft، «No Caching antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/no-caching/>
- Microsoft، «Cache-Aside pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft، «Caching guidance»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Builders' Library، «Caching challenges and strategies». <https://aws.amazon.com/builders-library/caching-challenges-and-strategies/>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، «HTTP Caching»، RFC 9111، IETF، 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- Martin Fowler، «TwoHardThings»، martinfowler.com. <https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش البيانات المشتقة، والذاكرات المؤقتة، ومفاضلات اتساقها.
- Wikipedia، «Cache (computing)». <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia، «Cache stampede». <https://en.wikipedia.org/wiki/Cache_stampede>
