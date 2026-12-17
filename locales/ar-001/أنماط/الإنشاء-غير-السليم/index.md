---
title: الإنشاء غير السليم
slug: الإنشاء-غير-السليم
category: anti-patterns
kind: anti-pattern
summary: إنشاء نسخة جديدة من كائن يُقصد إنشاؤه مرة واحدة ومشاركته، مثل مجمّع قاعدة بيانات أو عميل HTTP، في كل طلب.
aliases:
  - الإنشاء غير السليم
  - عميل لكل طلب
  - الإنشاء لكل استدعاء
  - Improper Instantiation
  - Client-per-Request
  - Per-Call Instantiation
tags:
  - performance
  - cloud
  - connection-management
  - resource-management
related:
  - مجمّع-الاتصالات
  - مجمّع-الكائنات
  - المفرد
  - حقن-التبعيات
  - وزن-الذبابة
  - التهيئة-الكسولة
  - قاعدة-البيانات-المشغولة
  - الإدخال-والإخراج-الثرثار
---
# الإنشاء غير السليم

## ملخص

الإنشاء غير السليم عادة بناء كائن مكلف قابل للمشاركة، مثل مجمّع اتصالات قاعدة بيانات، أو عميل HTTP، أو عميل SDK سحابي، أو قالب مترجم، داخل مسار الكود الذي يعمل لكل طلب، ورميه بعد لحظة. ويدفع كل بناء كلفة إعداد (مقابس، ومصافحات TLS، ومصادقة، وعمليات بحث عن بيانات وصفية) صُمم الكائن ليوزعها على آلاف الاستدعاءات. وتحت حمل خفيف لا يبدو شيء خاطئًا؛ وتحت حمل حقيقي تنفد من الخدمة المقابس، أو الاتصالات، أو الذاكرة ويتسلق زمن الاستجابة بلا سبب واضح.

## أسماء أخرى

يستخدم كتالوج أنماط الأداء المضادة في Azure من Microsoft الاسم Improper Instantiation. وستسمع أيضًا «عميل لكل طلب»، أو «إنشاء المجمّع داخل المعالج»، أو، في عالم .NET، مشكلة «`HttpClient` لكل طلب» المحددة التي جعلت النمط مشهورًا.

## الأعراض

- **تنهار الإنتاجية قبل وحدة المعالجة.** تتشبع الخدمة عند معدل طلبات متواضع بينما تبدو وحدة المعالجة والذاكرة بخير. والحد شيء قابل للعد: المقابس، أو اتصالات قاعدة البيانات، أو مقابض الملفات.
- **أخطاء استنزاف المقابس.** تظهر أخطاء مثل `EADDRNOTAVAIL`، أو «address already in use»، أو «cannot assign requested address» على جانب العميل. وتقبع آلاف المقابس في `TIME_WAIT`، كلٌّ منها يحتجز [منفذًا مؤقتًا](https://en.wikipedia.org/wiki/Ephemeral_port) لدقيقة أو أكثر بعد إغلاقه.
- **تبلّغ قاعدة البيانات عن «too many connections».** فتح كل طلب مجمّعًا جديدًا، فترى قاعدة البيانات أعداد اتصالات تتناسب مع الطلبات المتزامنة مضروبة في النسخ، بدلًا من عدد صغير مستقر.
- **زمن استجابة عالٍ للبايت الأول.** تُظهر التتبعات اتصال TCP ومصافحة TLS في كل استدعاء صادر، حيث توقعت [اتصالًا دائمًا](https://en.wikipedia.org/wiki/HTTP_persistent_connection) معاد استخدامه.
- **نمو الذاكرة وضغط جمع المهملات.** تُخصص كائنات كبيرة (مجمّعات، ومحللات، وذاكرات مؤقتة داخل عملاء SDK) وتُرمى لكل طلب.
- **تنجح اختبارات الحمل، ويفشل الإنتاج.** اختبار قصير بتزامن منخفض لا يبلغ أبدًا الحدود التي يبلغها حمل إنتاج مستدام.

## الأسباب

- **أدلة بدء سريع منسوخة ملصوقة.** كثيرًا ما يُظهر التوثيق «أنشئ عميلًا، أجرِ استدعاءً» في بضعة أسطر. وملصوقة في معالج طلب، تعمل خطوة «أنشئ» في كل مرة.
- **غرائز تنظيف في غير موضعها.** المطورون الذين تعلموا التخلص من كل ما ينشئونه يكتبون `try { ... } finally { client.close() }` حول كل استدعاء، وهو صحيح لاتصال مستعار من مجمّع وخاطئ للمجمّع نفسه.
- **الخوف من الحالة المشتركة.** تتجنب بعض الفرق الكائنات طويلة العمر لأنها صادفت مرة خطأ أمان خيوط. ومعظم العملاء والمجمّعات الحديثة مصممة للاستخدام المتزامن، وتوثيقها يقول ذلك.
- **بناء مخفي.** دالة مساعدة أو تسجيل حقن تبعيات بعمر عابر ينشئ عميلًا جديدًا في كل مرة يُحَل فيها، فتكون المشكلة غير مرئية عند موضع الاستدعاء.
- **التفكير بلا خوادم ولكل استدعاء.** في منصات الدوال، يعمل الكود داخل المعالج لكل استدعاء، بينما يعمل الكود على مستوى الوحدة مرة لكل حاوية. ووضع إعداد العميل في المعالج خطأ شائع.

## العواقب

- **استنزاف الموارد.** المنافذ المؤقتة، وواصفات الملفات، وخانات اتصالات قاعدة البيانات محدودة. ونفادها يحوّل مشكلة أداء إلى انقطاع.
- **زمن استجابة مهدر.** قد تكلف مصافحة TLS إلى منطقة بعيدة عشرات الميلي ثواني، تُدفع في كل طلب بدلًا من مرة لكل عمر اتصال.
- **حمل منقول إلى التبعيات.** يصادق كل مجمّع جديد مع قاعدة البيانات، التي تصرف وحدة المعالجة على إعداد الاتصالات بدلًا من الاستعلامات. وكثيرًا ما يظهر هذا [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/) رغم أن الاستعلامات رخيصة.
- **إخفاقات غير متوقعة تحت التوسع الأفقي.** تضاعف إضافة النسخ عدد الاتصالات، فـ«إصلاح» التوسع الأفقي يجعل حد قاعدة البيانات يصل أسرع.
- **تحسينات ضائعة.** كثيرًا ما تحتجز الكائنات المبنية لإعادة الاستخدام ذاكرات مؤقتة (نتائج DNS، والتعليمات المحضرة، ورموز المصادقة، والبيانات الوصفية للمخطط) لا تحصل أبدًا على فرصة للإحماء.

## مثال

تكشف خدمة مخزون نقطة نهاية تعيد مستويات المخزون لـSKU (رمز تعريف المخزون). وينشئ المطور مجمّع PostgreSQL داخل المعالج وينهيه عند الانتهاء، معتقدًا أن هذا يُبقي الموارد مرتبة.

```typescript
import { createServer } from "node:http";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

async function getStockLevels(sku: string): Promise<StockLevel[]> {
  // Anti-pattern: a brand-new pool (and TCP + TLS + auth handshake) per request.
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  try {
    const result = await pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  } finally {
    await pool.end();
  }
}

async function notifyReorder(sku: string): Promise<void> {
  // Same mistake for HTTP: a new keep-alive agent per call means nothing is ever kept alive.
  const { Agent, request } = await import("node:https");
  const agent = new Agent({ keepAlive: true });
  await new Promise<void>((resolve, reject) => {
    const req = request("https://purchasing.example.com/reorders", { method: "POST", agent }, (res) => {
      res.resume();
      res.on("end", () => resolve());
    });
    req.on("error", reject);
    req.end(JSON.stringify({ sku }));
  });
  agent.destroy();
}

createServer(async (req, res) => {
  const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
  const levels = await getStockLevels(sku);
  if (levels.every((l) => l.onHand === 0)) await notifyReorder(sku);
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(levels));
}).listen(8080);
```

عند 20 طلبًا في الثانية يعمل هذا. وعند 500 طلب في الثانية عبر عشر نسخ، ترى قاعدة البيانات آلاف محاولات الاتصال في الثانية، كلٌّ منها مصادَق ثم مهدوم، وترى خدمة المشتريات مصافحة TLS جديدة لكل إعادة طلب. وإعداد `max: 10` بلا معنى، لأن كل مجمّع يخدم استعلامًا واحدًا بالضبط.

## الحل بعد إعادة الهيكلة

أنشئ الكائنات القابلة للمشاركة مرة لكل عملية، ومرّرها إلى الكود الذي يحتاجها، وأغلقها فقط حين تتوقف العملية. يوزع المجمّع الاتصالات ويستعيدها؛ ويُبقي الوكيل المقابس مفتوحة بين الاستدعاءات.

```typescript
import { createServer } from "node:http";
import { Agent, request } from "node:https";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

// Long-lived, shared, safe for concurrent use. Created once at startup.
class InventoryRepository {
  constructor(private readonly pool: Pool) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const result = await this.pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  }
}

class PurchasingClient {
  constructor(private readonly agent: Agent, private readonly baseUrl: string) {}

  requestReorder(sku: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const req = request(
        new URL("/reorders", this.baseUrl),
        { method: "POST", agent: this.agent, headers: { "content-type": "application/json" }, timeout: 2_000 },
        (res) => {
          res.resume();
          res.on("end", () => (res.statusCode && res.statusCode < 300 ? resolve() : reject(new Error(`HTTP ${res.statusCode}`))));
        },
      );
      req.on("timeout", () => req.destroy(new Error("reorder request timed out")));
      req.on("error", reject);
      req.end(JSON.stringify({ sku }));
    });
  }
}

// Composition root: the only place that constructs infrastructure.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20, idleTimeoutMillis: 30_000 });
const agent = new Agent({ keepAlive: true, maxSockets: 50 });
const inventory = new InventoryRepository(pool);
const purchasing = new PurchasingClient(agent, "https://purchasing.example.com");

const server = createServer(async (req, res) => {
  try {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    const levels = await inventory.stockFor(sku);
    if (levels.every((l) => l.onHand === 0)) await purchasing.requestReorder(sku);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(levels));
  } catch {
    res.writeHead(503).end();
  }
}).listen(8080);

// Close shared resources once, on shutdown.
process.on("SIGTERM", () => {
  server.close(async () => {
    agent.destroy();
    await pool.end();
  });
});
```

التغييرات صغيرة لكنها تغيّر ملف الموارد كليًا:

- يُنشأ المجمّع مرة، عند البدء، بحجم مقصود. وترى قاعدة البيانات الآن 20 اتصالًا على الأكثر لكل نسخة، وتستطيع إجراء الحساب: عدد النسخ مضروبًا في حجم المجمّع يجب أن يتسع تحت حد اتصالات قاعدة البيانات.
- يعيد HTTP الصادر استخدام المقابس، فتحدث مصافحة TLS مرة لكل اتصال، ويحد `maxSockets` عدد الاتصالات التي تستطيع الخدمة فتحها إلى المشتريات.
- يعيش البناء في مكان واحد، جذر التركيب، ما يجعل الأعمار مرئية وقابلة للاختبار. ومع حاوية [حقن التبعيات](../حقن-التبعيات/)، سجّل هذه الكائنات بعمر مفرد بدلًا من عمر عابر.
- ما زال التنظيف يحدث، لكن بالحبيبية الصحيحة: مرة، حين تتوقف العملية.

بعض الملاحظات لتطبيق الإصلاح في أماكن أخرى:

- **اقرأ توثيق العميل عن أمان الخيوط والعمر.** تقول معظم عملاء SDK الرسمية (لقواعد البيانات، وتخزين الكائنات، ووسطاء الرسائل، وHTTP) صراحةً إن نسخة واحدة ينبغي إعادة استخدامها طوال عمر التطبيق. وإرشاد Microsoft لـ`HttpClient` في .NET مثال معروف.
- **انتبه للحالة القديمة في الكائنات طويلة العمر.** عميل يحل DNS مرة ويُبقي الاتصالات للأبد لن يلاحظ تجاوز فشل. واضبط أعمار الاتصالات أو مهل الخمول حتى تُدوَّر الاتصالات دوريًا، بدلًا من العودة إلى الإنشاء لكل طلب.
- **في الدوال بلا خوادم، هيّئ خارج المعالج.** يعمل الكود على مستوى الوحدة مرة لكل حاوية ويُعاد استخدامه عبر الاستدعاءات الدافئة.
- **لا تخلط بين كائن مشترك وحالة عامة قابلة للتغيير.** شارك المجمّع والعميل؛ وأبقِ البيانات الخاصة بالطلب (هوية المستخدم، وحالة المعاملة) في كائنات لكل طلب.
- **أثبته بالمقاييس.** تتبّع الاتصالات المفتوحة، ومعدل إنشاء الاتصالات، والمقابس في `TIME_WAIT`. وبعد الإصلاح، ينبغي أن ينخفض معدل الإنشاء إلى ما يقارب الصفر في الحالة المستقرة.

## متى تستخدمه

إنشاء كائن لكل طلب أحيانًا الخيار الصحيح المقصود:

- **الكائن رخيص ولا يحتجز موارد خارجية.** كائنات القيمة، وكائنات نقل البيانات الصغيرة، والسياق بنطاق الطلب يُقصد إنشاؤها لكل طلب.
- **الكائن غير آمن للاستخدام المتزامن ولا يمكن تجميعه.** تحتفظ بعض المشغّلات أو المحللات القديمة بحالة لكل استدعاء. وفضّل مجمّعًا من النسخ، لكن إن كان الاستخدام نادرًا، فقد يكون الإنشاء لكل استدعاء مقبولًا.
- **العزل أهم من الأداء.** نص برمجي إداري لمرة واحدة، أو اختبار يحتاج عميلًا جديدًا لتجنب الحالة المشتركة، أو حد أمني يجب ألا تختلط فيه بيانات اعتماد المستأجرين أبدًا.
- **حجم منخفض جدًا ومتقطع.** مهمة ليلية تجري ثلاثة استدعاءات لا تكسب شيئًا من عميل طويل العمر، وعميل قصير العمر يتجنب إبقاء اتصالات خاملة مفتوحة طوال اليوم.

## متى لا تستخدمه

- **في أي مسار طلب ساخن.** المجمّعات، وعملاء HTTP، وعملاء SDK، والتعبيرات النمطية أو القوالب المترجمة تنتمي إلى نطاق العملية.
- **حين يغلّف الكائن اتصالات شبكة.** المقابس وجلسات TLS هي بالضبط المورد المكلف الذي يوجد العميل لإعادة استخدامه.
- **حين تتوسع أفقيًا.** الإنشاء لكل طلب يضاعف أعداد الاتصالات بعدد النسخ وسيبلغ حدود قاعدة البيانات أو المنافذ.
- **في معالجات الدوال بلا خوادم مع إعادة الاستخدام الدافئة.** إنشاء العملاء داخل المعالج يرمي الفائدة الرئيسية للحاوية الدافئة.
- **حين توثّق المكتبة عمرًا مفردًا.** مقاومة العمر المقصود تستدعي مشكلات أداء وأخطاء خفية معًا.

## أنماط ذات صلة

- [مجمّع الاتصالات](../مجمّع-الاتصالات/): الآلية التي يهزمها الإنشاء غير السليم بإنشاء مجمّع جديد لكل طلب.
- [مجمّع الكائنات](../مجمّع-الكائنات/): النمط العام لإعادة استخدام الكائنات المكلفة التي لا يمكن مشاركتها بالتزامن.
- [المفرد](../المفرد/): طريقة لضمان نسخة واحدة، وإن كان تمرير النسخة صراحةً عادةً أنظف من دالة وصول عامة.
- [حقن التبعيات](../حقن-التبعيات/): يجعل الأعمار صريحة؛ وتسجيل عميل بعمر عابر سبب مخفي شائع.
- [التهيئة الكسولة](../التهيئة-الكسولة/): تنشئ الكائن المشترك عند أول استخدام بدلًا من عند البدء، ومرة واحدة فقط مع ذلك.
- [وزن الذبابة](../وزن-الذبابة/): يشارك الحالة الجوهرية غير القابلة للتغيير عبر استخدامات كثيرة، شكل ذو صلة من إعادة الاستخدام.
- [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/): عرض قد تراه حين تصرف قاعدة البيانات وقتها في قبول الاتصالات.
- [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/): نمط أداء مضاد شقيق عن استدعاءات صغيرة كثيرة جدًا بدلًا من عملاء جدد كثيرين جدًا.

## المراجع وقراءات إضافية

- Microsoft، «Improper Instantiation antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/improper-instantiation/>
- Microsoft، «Performance antipatterns for cloud applications»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Microsoft، «Guidelines for using HttpClient»، توثيق .NET. <https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines>
- توثيق Node.js، وحدة «HTTP»، بما فيها `http.Agent` وسلوك keep-alive. <https://nodejs.org/api/http.html>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. يغطي مجمّعات الاتصالات، واستنزاف الموارد، وأنماط السعة المضادة. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia، «Connection pool». <https://en.wikipedia.org/wiki/Connection_pool>
- Wikipedia، «HTTP persistent connection». <https://en.wikipedia.org/wiki/HTTP_persistent_connection>
- Wikipedia، «Ephemeral port». <https://en.wikipedia.org/wiki/Ephemeral_port>
