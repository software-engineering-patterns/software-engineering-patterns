---
title: متعدد النسخ
slug: متعدد-النسخ
category: object-oriented-design
kind: pattern
summary: اضمن نسخة واحدة بالضبط من الصنف لكل مفتاح، وامنح المستدعين نقطة وصول واحدة تعيد النسخة الخاصة بمفتاح، وتنشئها عند أول طلب.
aliases:
  - المتعدد
  - سجل المفردات
  - المفرد ذو المفتاح
  - Multiton
  - Registry of Singletons
  - Keyed Singleton
tags:
  - creational
  - instance-control
  - caching
  - global-state
related:
  - المفرد
  - وزن-الذبابة
  - مجمّع-الكائنات
  - السجل
  - التهيئة-الكسولة
  - خريطة-الهوية
  - حقن-التبعيات
  - طريقة-المصنع
---
# متعدد النسخ

## ملخص

يعمّم المتعدد [المفرد](../المفرد/) من «نسخة واحدة» إلى «نسخة واحدة لكل مفتاح». يحتفظ الصنف بخريطة خاصة من المفاتيح إلى النسخ ويكشف دالة بحث مثل `forRegion("eu-west")` تعيد النسخة الموجودة لذلك المفتاح أو تنشئها أول مرة. وكل مستدعٍ يطلب المفتاح نفسه يحصل على الكائن نفسه، فتُشارَك الموارد المكلفة أو ذات الحالة بدلًا من تكرارها.

## أسماء أخرى

سجل المفردات (Registry of Singletons)، والمفرد ذو المفتاح (Keyed Singleton). تستخدم [مقالة ويكيبيديا](https://en.wikipedia.org/wiki/Multiton_pattern) اسم «multiton»؛ وتصف بعض نصوص Java الفكرة نفسها بأنها «سجل مفردات»، وهي أيضًا الطريقة التي يقترح بها كتاب Design Patterns البحث بالاسم عن المفردات المشتقة.

## الغرض

التحكم في إنشاء النسخ بحيث توجد نسخة حية واحدة على الأكثر لكل مفتاح في فضاء مفاتيح معروف أو متنامٍ، ومنح البرنامج كله مكانًا واحدًا للحصول على تلك النسخة.

## المشكلة

تشحن خدمة الطلبات لديك إلى عملاء في ثلاث مناطق. لكل منطقة قاعدة بيانات مخزون خاصة بها، ويحمل كل عميل قاعدة بيانات مجمّع اتصالات من عشرين مقبسًا، وذاكرة مؤقتة للعبارات المجهزة، وفحص سلامة في الخلفية. فتح واحد بطيء (مصافحة TLS لكل مقبس) والاحتفاظ بواحد مكلف.

أنشأت النسخة الأولى عميلًا حيثما احتيج إليه:

```typescript
async function reserveStock(order: Order): Promise<void> {
  const db = await InventoryDb.connect(regionConfig[order.region]);
  await db.reserve(order.lines);
}
```

تحت الحمل، فتح كل طلب مجمّعًا جديدًا، وبلغت قواعد البيانات حدود اتصالاتها، وتسربت مؤقتات فحص السلامة. فجعل أحدهم العميل مفردًا، فأصلح ذلك التسريب لمنطقة واحدة وكسر المنطقتين الأخريين. وأضاف آخر `Map<Region, InventoryDb>` على مستوى الوحدة، ثم أضافت وحدة ثانية خريطتها الخاصة، فعادت العملية تحتفظ بمجمّعين لكل منطقة. ولاحظ مطوّر ثالث أن طلبين أولين متزامنين لـ`"ap-south"` فاتتهما الخريطة كلاهما واتصل كلاهما.

ما تريده سهل القول: عميل واحد لكل منطقة، يُنشأ أول مرة يحتاجه أحد، ويتشاركه الجميع بعد ذلك، ويستحيل بناؤه بأي طريقة أخرى.

## السياق والقوى المؤثرة

- **النسخ مكلفة أو ذات حالة.** ينبغي ألا تُكرَّر الاتصالات والذواكر المؤقتة ودلاء تحديد المعدل ومقابض الملفات للمورد الأساسي نفسه.
- **الهوية مهمة لكل مفتاح.** كائنان للعملة نفسها أو المستأجر نفسه أو الطابعة نفسها سيختلفان حول الحالة أو يهدران الموارد.
- **فضاء المفاتيح معروف أو ينمو ببطء.** حفنة من المناطق، وبضع مئات من العملات، ومجموعة مستأجرين تتغير يوميًا لا مع كل طلب.
- **المستدعون موزعون عبر قاعدة الشيفرة.** تمرير خريطة واحدة إلى كل مكان يبدو ثقيلًا، فيلجأ الناس إلى نقطة وصول عامة.
- **الوصول العام عبء.** البحث الساكن ترابط مخفي: لا تستطيع الاختبارات استبدال بدائل مزيفة بسهولة، وتتسرب الحالة بين حالات الاختبار.
- **قد تحتاج النسخ إلى الزوال.** يُنهى مستأجر، أو تُفرَّغ منطقة؛ والخريطة المتنامية بلا توقف تسريب ذاكرة متنكر.
- **قد يكون الإنشاء غير متزامن ومتزامن الحدوث.** في JavaScript، يمكن لمستدعيين أن تفوتهما الذاكرة المؤقتة قبل أن ينتهي أيٌّ منهما من إنشاء النسخة.

## الحل

اجعل المُنشئ خاصًا. واحتفظ بخريطة خاصة ساكنة من المفتاح إلى النسخة. واكشف دالة وصول ساكنة تبحث عن المفتاح، وتنشئ النسخة وتخزّنها عند عدم وجودها، وتعيدها. والإنشاء كسول ([التهيئة الكسولة](../التهيئة-الكسولة/)) إلا إذا كان فضاء المفاتيح مجموعة صغيرة مغلقة، فيمكنك حينها إنشاء كل النسخ مسبقًا.

المشاركون هم:

- **صنف المتعدد**: النوع الذي تُضبط نسخه. يخفي مُنشئه.
- **المفتاح**: قيمة تعرّف نسخة، مثل رمز منطقة، أو رمز عملة، أو معرّف مستأجر. ويجب أن يكون للمفاتيح تساوٍ مستقر (سلاسل نصية، أو أرقام، أو صيغة نصية قانونية لمفتاح مركّب).
- **خريطة النسخ**: التخزين الخاص من المفتاح إلى النسخة. في TypeScript هي `Map`، وكثيرًا ما تكون `Map<Key, Promise<Instance>>` حين يكون الإنشاء غير متزامن.
- **دالة الوصول**: الطريقة الساكنة (`for(key)` و`of(code)` و`getInstance(name)`) التي تعيد النسخة الخاصة بمفتاح.
- **عمليات دورة حياة اختيارية**: طرق لتحرير مفتاح واحد أو مسح كل المفاتيح، للإيقاف وللاختبارات.

بنية البيانات الأساسية مجرد [مصفوفة ترابطية](https://en.wikipedia.org/wiki/Associative_array). وما يجعلها نمطًا هو الضمان: لأنه لا أحد غيرها يستطيع استدعاء المُنشئ، فالخريطة هي المصدر الوحيد للنسخ.

## البنية

```mermaid
classDiagram
    class InventoryDb {
        -instances: Map$
        -constructor(region, pool)
        +forRegion(region)$ Promise~InventoryDb~
        +release(region)$ Promise~void~
        +reserve(lines) Promise~void~
    }
    class Client {
        +placeOrder(order)
    }
    class Pool {
        +query(sql, params)
        +end()
    }
    Client ..> InventoryDb : forRegion(order.region)
    InventoryDb --> Pool : owns one
    InventoryDb --> InventoryDb : instances by key
```

يستدعي عميل دالة الوصول الساكنة `forRegion` بمفتاح. تفحص دالة الوصول الخريطة الخاصة؛ فإن وجدته أعادت النسخة المخزنة، وإن لم تجده بنت واحدة جديدة عبر المُنشئ الخاص، وخزّنتها، وأعادتها. وتملك كل نسخة مجمّعها الخاص. ولا يرى العملاء الخريطة أبدًا ولا يستدعون `new` أبدًا.

## مثال

عميل المخزون أدناه متعدد مفتاحه المنطقة. والإنشاء غير متزامن لأن الاتصال يستغرق وقتًا، فتخزّن الخريطة وعودًا: المستدعي الثاني الذي يصل بينما ما زال الاتصال الأول قيد الإنشاء يحصل على الوعد الجاري نفسه بدلًا من بدء اتصال آخر. ويُزال الاتصال الفاشل من الخريطة حتى يستطيع المستدعي التالي إعادة المحاولة.

```typescript
type Region = "us-east" | "eu-west" | "ap-south";

interface Pool {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  end(): Promise<void>;
}

interface OrderLine { sku: string; quantity: number }

// Assume this is provided by your database driver.
declare function createPool(connectionString: string, size: number): Promise<Pool>;

const connectionStrings: Record<Region, string> = {
  "us-east": "postgres://inventory.us-east.internal/inv",
  "eu-west": "postgres://inventory.eu-west.internal/inv",
  "ap-south": "postgres://inventory.ap-south.internal/inv",
};

export class InventoryDb {
  static readonly #instances = new Map<Region, Promise<InventoryDb>>();

  private constructor(readonly region: Region, private readonly pool: Pool) {}

  static forRegion(region: Region): Promise<InventoryDb> {
    const existing = InventoryDb.#instances.get(region);
    if (existing) return existing;

    const created = createPool(connectionStrings[region], 20).then(
      (pool) => new InventoryDb(region, pool),
    );
    InventoryDb.#instances.set(region, created);
    // Do not cache failures: drop the entry so a later call can retry.
    created.catch(() => InventoryDb.#instances.delete(region));
    return created;
  }

  static async release(region: Region): Promise<void> {
    const pending = InventoryDb.#instances.get(region);
    InventoryDb.#instances.delete(region);
    const db = await pending?.catch(() => undefined);
    await db?.pool.end();
  }

  static async releaseAll(): Promise<void> {
    await Promise.all([...InventoryDb.#instances.keys()].map((r) => InventoryDb.release(r)));
  }

  async reserve(lines: readonly OrderLine[]): Promise<void> {
    for (const line of lines) {
      const rows = await this.pool.query<{ reserved: boolean }>(
        "UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1 RETURNING true AS reserved",
        [line.quantity, line.sku],
      );
      if (rows.length === 0) throw new Error(`Out of stock in ${this.region}: ${line.sku}`);
    }
  }
}
```

يطلب المستدعون المنطقة التي يحتاجونها ولا يديرون الاتصال أبدًا:

```typescript
interface Order { id: string; region: Region; lines: OrderLine[] }

async function placeOrder(order: Order): Promise<void> {
  const db = await InventoryDb.forRegion(order.region);
  await db.reserve(order.lines);
}

// Two concurrent first requests for the same region share one connect.
const [a, b] = await Promise.all([
  InventoryDb.forRegion("eu-west"),
  InventoryDb.forRegion("eu-west"),
]);
console.log(a === b); // true

// On shutdown, close every pool that was opened.
process.once("SIGTERM", () => void InventoryDb.releaseAll());
```

حين يكون فضاء المفاتيح صغيرًا ومغلقًا، يستطيع المتعدد إنشاء كل النسخ بشغف وجعل مقارنة الهوية آمنة. ونوع العملة هو الحالة الكلاسيكية: `Currency.of("USD") === Currency.of("USD")` صحيحة، فيمكنك مقارنة العملات بـ`===` واستخدامها مفاتيح في الخرائط.

```typescript
export class Currency {
  static readonly #byCode = new Map<string, Currency>();

  private constructor(readonly code: string, readonly minorUnits: number) {}

  static {
    for (const [code, minor] of [["USD", 2], ["EUR", 2], ["JPY", 0], ["KWD", 3]] as const) {
      Currency.#byCode.set(code, new Currency(code, minor));
    }
  }

  static of(code: string): Currency {
    const currency = Currency.#byCode.get(code.toUpperCase());
    if (!currency) throw new RangeError(`Unsupported currency: ${code}`);
    return currency;
  }
}

const price = { amountMinor: 1_999, currency: Currency.of("usd") };
console.log(price.currency === Currency.of("USD")); // true
```

ملاحظة عن الاختبار: لأن الصنفين كليهما يحملان حالة ساكنة، يجب أن تعيد الاختبارات التي تلمسهما ضبطها. `releaseAll()` في خطاف `afterEach` تُبقي اختبارات المخزون مستقلة، لكن لا شيء يتيح لاختبار حقن مجمّع مزيف. وهذا القيد هو السبب الرئيسي لقراءة المفاضلات أدناه قبل اختيار هذا النمط.

## متى تستخدمه

- حين تحتاج إلى كائن واحد على الأكثر لكل مورد خارجي (عميل واحد لكل جزء من قاعدة البيانات، ومحدد معدل واحد لكل مفتاح API، ومشغّل طابعة واحد لكل جهاز) وكان إنشاء نسخ مكررة سيهدر الموارد أو يفسد الحالة.
- حين يكون لنوع قيمة مجموعة صغيرة مغلقة من الأعضاء وتكون مقارنة الهوية مفيدة، كما في العملات ووحدات القياس وطرق HTTP.
- حين تكون النسخ مكلفة الإنشاء وتُطلب مرارًا بالمفتاح نفسه من أجزاء غير مترابطة من البرنامج.
- حين تكتب مكتبة ويجب أن تُشارَك النسخ بين مستدعين لا يستطيعون التنسيق، كما في المسجّلات المسمّاة.
- حين يجب ألا تنشئ الطلبات الأولى المتزامنة نسخًا مكررة، وتريد فرض هذه القاعدة في مكان واحد.

## متى لا تستخدمه

- حين لا توجد إلا نسخة واحدة أبدًا. استخدم [المفرد](../المفرد/)، أو الأفضل، أنشئ كائنًا واحدًا عند بدء التشغيل ومرّره.
- حين يستطيع التطبيق امتلاك النسخ. فالخريطة المبنية عند بدء التشغيل والمسلّمة إلى المستهلكين عبر [حقن التبعيات](../حقن-التبعيات/) تعطي المشاركة نفسها دون حالة ساكنة، وهي أسهل كثيرًا في الاختبار.
- حين يكون فضاء المفاتيح غير محدود أو مدفوعًا بمدخلات المستخدم (معرّفات الجلسات، ومعرّفات الطلبات). فالخريطة تنمو بلا نهاية؛ استخدم ذاكرة مؤقتة بطرد أو [مجمّع الكائنات](../مجمّع-الكائنات/) بدلًا من ذلك.
- حين تريد مشاركة حالة جوهرية غير قابلة للتغيير بين كائنات خفيفة كثيرة. فذلك [وزن الذبابة](../وزن-الذبابة/)، الذي يعيش عادةً خلف مصنع ولا يحتاج إلى نقطة وصول عامة.
- حين تحتاج إلى كائن واحد في الذاكرة لكل صف في قاعدة البيانات داخل وحدة عمل. فتلك [خريطة الهوية](../خريطة-الهوية/)، نطاقها جلسة لا العملية كلها.
- حين يجب أن تكون النسخ قابلة للتبادل وإعادة التدوير بدلًا من تعريفها بمفتاح. فذلك [مجمّع الكائنات](../مجمّع-الكائنات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نسخة واحدة بالضبط لكل مفتاح، يفرضها الصنف نفسه | حالة عامة ساكنة: ترابط مخفي بين كل مستدعٍ والصنف |
| الإنشاء الكسول يعني أنك لا تدفع إلا للمفاتيح المستخدمة | لا تستطيع الاختبارات استبدال بديل مزيف دون خطافات إضافية، وتتسرب الحالة بين الاختبارات |
| مقارنة الهوية (`===`) صالحة لنسخ المفتاح نفسه | قد تنمو الخريطة بلا حد وتسرّب الذاكرة والموارد |
| مكان واحد لمعالجة التزامن وإعادة المحاولة والإيقاف | العمر هو عمر العملية ما لم تبنِ منطق تحرير |
| لا يحتاج المستدعون إلى توصيل؛ تستطيع أي وحدة الحصول على نسخة | التبعيات غير مرئية في تواقيع المُنشئات، ما يضر بالمقروئية |

التوتر المحوري بين المشاركة المريحة والملكية الصريحة. يجعل المتعدد المشاركة بلا جهد لأن أي شيفرة تستطيع استدعاء دالة الوصول، وتلك الراحة نفسها هي ما يجعل التبعية غير مرئية والحالة عامة. إن كان لتطبيقك مسار بدء تشغيل واضح، فابنِ الخريطة ذات المفاتيح هناك ومرّرها إلى الشيفرة التي تحتاجها؛ فتحتفظ بضمان «واحد لكل مفتاح» دون دالة الوصول الساكنة. واحتفظ بالمتعدد الكلاسيكي للمكتبات ومجموعات القيم المغلقة، حيث لا يوجد جذر تركيب يملك النسخ.

## ملاحظات التنفيذ

- **خزّن الوعود للإنشاء غير المتزامن.** تخزين النسخة بعد `await` فقط يتيح للمستدعين المتزامنين إنشاء نسخ مكررة. وتخزين الوعد فورًا يغلق تلك النافذة. وأزل الوعود المرفوضة حتى لا يُخزَّن إخفاق عابر واحد إلى الأبد.
- **وحّد المفاتيح.** ينبغي أن يقابل `"usd"` و`"USD"` نسخة واحدة. وللمفاتيح المركّبة، ابنِ سلسلة نصية قانونية (`${tenantId}:${region}`) لأن `Map` في JavaScript تقارن مفاتيح الكائنات بالمرجع.
- **خطّط للتحرير.** وفّر `release(key)` و`releaseAll()` لإنهاء المستأجرين، والإيقاف المنظّم، والاختبارات. ولذواكر النسخ المؤقتة القابلة لإعادة الإنشاء، تتيح خريطة [مراجع ضعيفة](https://en.wikipedia.org/wiki/Weak_reference) (`WeakRef` مع `FinalizationRegistry`) جمع النسخ غير المستخدمة، وإن كان توقيت الجمع غير مضمون.
- **انتبه لتكرار الوحدات.** في Node.js، نسختان من حزمة في `node_modules`، أو وحدة محمّلة بـESM وCommonJS معًا، تعطيانك خريطتين ونسختين «مفردتين» لكل مفتاح. إن كان ذلك مهمًا، فثبّت الخريطة على `globalThis` تحت مفتاح `Symbol.for`.
- **بيئات التشغيل متعددة الخيوط تحتاج إلى قفل.** في Java أو C#، استخدم خريطة متزامنة بعملية ذرية «احسب إن لم يكن موجودًا» (`ConcurrentHashMap.computeIfAbsent`، و`ConcurrentDictionary.GetOrAdd` بقيم `Lazy<T>`) بدلًا من الفحص ثم الإدراج.
- **أخفِ المتعدد خلف واجهة لقابلية الاختبار.** يستطيع المستهلكون الاعتماد على دالة `(region: Region) => Promise<Inventory>` موصولة بـ`InventoryDb.forRegion` في الإنتاج وببديل مزيف في الذاكرة في الاختبارات. وهذا الفاصل الصغير يزيل أغلب ألم الاختبار.
- **لا تخلطه بالذاكرة المؤقتة.** قد تسلّم الذاكرة المؤقتة نسخًا مختلفة عبر الزمن مع انتهاء صلاحية المدخلات؛ أما المتعدد فيعد بالنسخة نفسها طوال عمر المفتاح.

## استخدامات معروفة

- تعيد `java.util.Currency.getInstance` في Java كائن `Currency` واحدًا لكل رمز ISO 4217؛ ويذكر توثيقها أنه لا توجد أبدًا أكثر من نسخة واحدة لعملة معيّنة.
- تعيد `logging.getLogger(name)` في Python كائن المسجّل نفسه لكل استدعاء بالاسم نفسه، وهكذا تتشارك الوحدات المنفصلة تهيئة التسجيل.
- تتبع `java.util.logging.Logger.getLogger(name)` في Java وعائلة `LoggerFactory.getLogger` في SLF4J نهج النسخ المسمّاة نفسه.
- أنواع `enum` في Java متعدد وقت الترجمة: مجموعة ثابتة من النسخ، واحدة لكل ثابت، يُبحث عنها بالاسم عبر `valueOf`.

## أنماط ذات صلة

- [المفرد](../المفرد/): الحالة الخاصة ذات المفتاح الواحد. ويرث المتعدد كل مخاوف الحالة العامة في المفرد.
- [وزن الذبابة](../وزن-الذبابة/): يشارك النسخ بالمفتاح أيضًا، لكن لتقليل الذاكرة لكائنات كثيرة دقيقة غير قابلة للتغيير؛ والمصنع تفصيل تطبيق، لا نقطة وصول عامة.
- [مجمّع الكائنات](../مجمّع-الكائنات/): يدير عدة نسخ قابلة للتبادل تُستعار وتُعاد؛ أما المتعدد فيدير نسخًا مميزة يعرّفها مفتاح.
- [السجل](../السجل/): كائن معروف لإيجاد كائنات أخرى؛ والمتعدد سجل يملك أيضًا إنشاء مدخلاته.
- [التهيئة الكسولة](../التهيئة-الكسولة/): الطريقة المعتادة التي ينشئ بها المتعدد كل نسخة عند أول طلب.
- [خريطة الهوية](../خريطة-الهوية/): كائن واحد في الذاكرة لكل هوية في قاعدة البيانات، نطاقه وحدة عمل لا العملية كلها.
- [حقن التبعيات](../حقن-التبعيات/): البديل المعتاد؛ فالخريطة ذات المفاتيح المحقونة تعطي المشاركة نفسها دون وصول ساكن.
- [طريقة المصنع](../طريقة-المصنع/): دالة الوصول طريقة مصنع تعيد أحيانًا كائنًا موجودًا بدلًا من جديد.

## المراجع وقراءات إضافية

- ويكيبيديا، «Multiton pattern». <https://en.wikipedia.org/wiki/Multiton_pattern>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يناقش مدخل المفرد سجلًا للمفردات يُبحث فيه بالاسم، وهو أصل هذا النمط.
- ويكيبيديا، «Singleton pattern». <https://en.wikipedia.org/wiki/Singleton_pattern>
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. يتناول طرق المصنع الساكنة التي تتحكم في النسخ وأنواع enum بوصفها مجموعة ثابتة من النسخ.
- Oracle، توثيق Java SE 21 API، «Currency». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Currency.html>
- Python Software Foundation، «logging: Logging facility for Python». <https://docs.python.org/3/library/logging.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. انظر «Registry» و«Identity Map». <https://martinfowler.com/eaaCatalog/registry.html>
- Mark Seemann وSteven van Deursen، *Dependency Injection Principles, Practices, and Patterns*، Manning، 2019. يشرح لماذا يمثّل الوصول الساكن المحيط مشكلة وكيف تدير الأعمار صراحةً بدلًا من ذلك. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
