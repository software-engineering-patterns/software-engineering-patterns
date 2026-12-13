---
title: الطلب الشرطي
slug: الطلب-الشرطي
category: api-design
kind: pattern
summary: أرفق بطلب HTTP شرطًا مسبقًا عن الإصدار الحالي للمورد حتى يتخطى الخادم عمليات النقل غير المتغيرة ويرفض الكتابات المبنية على بيانات قديمة.
aliases:
  - الطلب الشرطي
  - التحقق بـETag
  - الجلب الشرطي
  - فحص الشرط المسبق
  - Conditional Request
  - ETag Validation
  - Conditional GET
  - Precondition Check
tags:
  - http
  - rest
  - caching
  - concurrency
related:
  - القفل-المتفائل-دون-اتصال
  - التحكم-المتفائل-في-التزامن
  - مفتاح-عدم-التكرار
  - التخزين-المؤقت-الجانبي
  - القيمة-ذات-الإصدار
  - الاستجابة-الجزئية
  - تفاصيل-المشكلة
---
# الطلب الشرطي

## ملخص

يحمل الطلب الشرطي شرطًا مسبقًا، مثل «فقط إن تغير المورد منذ الإصدار X» أو «فقط إن كان لا يزال عند الإصدار X»، ويقيّمه الخادم قبل أداء العمل. في القراءات، يدع هذا الخادم يجيب بـ`304 Not Modified` بلا جسم حين تكون نسخة العميل حالية. وفي الكتابات، يدع الخادم يرفض بـ`412 Precondition Failed` حين غيّر أحد آخر المورد أولًا، ما يمنع التحديثات المفقودة.

## أسماء أخرى

التحقق بـETag (ETag Validation)، والجلب الشرطي (Conditional GET، لجانب القراءة)، وفحص الشرط المسبق (Precondition Check). ويسمّي AIP-154 لدى Google الاستخدام على جانب الكتابة «التحقق من حداثة المورد». ويسمّي *Patterns for API Design* النمط على جانب القراءة Conditional Request.

## الغرض

جعل طلبات HTTP تعتمد على إصدار المورد الذي رآه العميل آخر مرة، حتى لا تُنقل البيانات غير المتغيرة مجددًا وتُرفض التغييرات المبنية على بيانات قديمة بدلًا من الكتابة فوق عمل أحدث بصمت.

## المشكلة

يحرر فريق تسويق أسعار المنتجات في وحدة تحكم ويب. تفتح Ana المنتج `P-1001` بسعر $49.00 لتطبيق خصم 10 بالمئة. وبعد دقيقة يفتح Ben المنتج نفسه لإصلاح خطأ مطبعي في وصفه. تحفظ Ana أولًا، بسعر $44.10. ثم يحفظ Ben. ترسل وحدة تحكمه المنتج كله كما بدا حين فتحه، بما في ذلك السعر القديم $49.00. يختفي الخصم. لا خطأ، ولا مدخل سجل، مجرد [تحديث مفقود](https://en.wikipedia.org/wiki/Lost_update) سيلاحظه أحد بعد أيام حين تختلف تقارير المبيعات مع الحملة.

وعلى جانب القراءة، تستطلع وحدة التحكم نفسها قائمة المنتجات كل 30 ثانية لعرض مستويات مخزون طازجة. القائمة 400 كيلوبايت من JSON وتتغير بضع مرات في الساعة. ويكاد كل استطلاع ينزّل 400 كيلوبايت من بيانات متطابقة.

للمشكلتين الجذر نفسه: لا يستطيع الخادم معرفة أي إصدار من المورد يعمل منه العميل.

## السياق والقوى المؤثرة

- **HTTP عديم الحالة.** لا يتذكر الخادم ما قرأه كل عميل آخر مرة، فيجب أن يقوله العميل.
- **التحريرات المتزامنة طبيعية.** يحدّث مستخدمون متعددون، ومهام خلفية، وتكاملات الموارد نفسها.
- **الأقفال لا تلائم الويب.** إمساك قفل متشائم بينما يفكر مستخدم عشر دقائق في متصفح غير عملي.
- **عرض النطاق وعمل الخادم يكلّفان مالًا.** إعادة إرسال التمثيلات غير المتغيرة تهدر الاثنين.
- **تحتاج الذاكرات المؤقتة طريقة رخيصة لإعادة التحقق.** تريد [ذاكرة الويب المؤقتة](https://en.wikipedia.org/wiki/Web_cache) أن تسأل «هل نسختي لا تزال جيدة؟» دون تنزيلها مجددًا.
- **يتفاوت العملاء في التطور.** لن يرسل بعضهم شروطًا مسبقة ما لم يُجبروا.

## الحل

أعطِ كل تمثيل **مُتحقِّقًا** ودع العملاء يرسلونه عائدًا شرطًا مسبقًا. يعرّف RFC 9110 متحققَين وأربع ترويسات شروط مسبقة رئيسية.

**المتحققات**، تُرسل في الاستجابات:

- [`ETag`](https://en.wikipedia.org/wiki/HTTP_ETag) (وسم الكيان): نص معتم يعرّف إصدارًا محددًا من التمثيل، مثل `"v17"`. يتغير ETag **القوي** كلما تغيرت البايتات. ويتغير ETag **الضعيف**، المسبوق بـ`W/`، فقط حين يتغير المعنى تغيرًا مهمًا.
- `Last-Modified`: طابع زمني بدقة ثانية واحدة. أبسط، لكنه أخشن من اللازم حين تقع كتابتان في الثانية نفسها.

**الشروط المسبقة**، تُرسل في الطلبات:

- `If-None-Match: "v17"` على `GET`: «أرسل الجسم فقط إن اختلف ETag الحالي». ويجيب الخادم بـ`304 Not Modified` حين يتطابق. ويستخدم هذا المقارنة الضعيفة.
- `If-Modified-Since`: صيغة الطابع الزمني للفحص نفسه.
- `If-Match: "v17"` على `PUT`، أو `PATCH`، أو `DELETE`: «طبّق هذا فقط إن كان ETag الحالي لا يزال `"v17"`». ويجيب الخادم بـ`412 Precondition Failed` خلاف ذلك. ويستخدم هذا المقارنة القوية.
- `If-Unmodified-Since`: صيغة الطابع الزمني لـ`If-Match`.

صيغتان خاصتان جديرتان بالمعرفة. يعني `If-None-Match: *` على `PUT` «أنشئ فقط إن لم يوجد شيء بعد»، ما يمنع عميلين من إنشاء المورد نفسه كليهما. ويجعل `If-Range` طلب النطاق شرطيًا، حتى لا يلصق تنزيل مستأنف بايتات من إصدارين مختلفين لملف.

ولجعل العملاء يستخدمون الشروط المسبقة في الكتابات، يستطيع الخادم الاستجابة بـ`428 Precondition Required` (RFC 6585) للتحديثات غير الشرطية.

المشاركون هم **العميل**، الذي يخزن المتحقق الذي استلمه ويعيده؛ و**الخادم**، الذي يحسب المتحققات ويقيّم الشروط المسبقة قبل التصرف؛ و**مصدر الإصدار**، عادةً رقم إصدار صف، أو عداد مراجعات، أو تجزئة محتوى؛ واختياريًا **الذاكرات المؤقتة الوسيطة**، التي تستخدم الترويسات نفسها لإعادة التحقق من الاستجابات المخزنة.

هذا [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) معبّرًا عنه بـHTTP: ETag هو رقم الإصدار، و`412` هو التعارض.

## البنية

```mermaid
sequenceDiagram
    participant A as Ana's console
    participant B as Ben's console
    participant S as Product API
    A->>S: GET /products/P-1001
    S-->>A: 200, ETag: "7"
    B->>S: GET /products/P-1001
    S-->>B: 200, ETag: "7"
    A->>S: PATCH price, If-Match: "7"
    S-->>A: 200, ETag: "8"
    B->>S: PATCH description, If-Match: "7"
    S-->>B: 412 Precondition Failed
    B->>S: GET /products/P-1001, If-None-Match: "7"
    S-->>B: 200, ETag: "8" (fresh copy)
    B->>S: PATCH description, If-Match: "8"
    S-->>B: 200, ETag: "9"
```

تقرأ وحدتا التحكم الإصدار 7. تنجح كتابة Ana وترفع الإصدار إلى 8. ولا تزال كتابة Ben تدّعي الإصدار 7، فيرفضها الخادم بدلًا من الكتابة فوق سعر Ana. وتعيد وحدة تحكم Ben الجلب (`GET` شرطي يعيد الجسم الجديد لأن ETag تغير)، وتعيد تطبيق تحريره، وتنجح. ويحصل استطلاع لاحق يرسل `If-None-Match: "9"` على `304` بلا جسم حتى يتغير شيء.

## مثال

تشتق واجهة المنتجات البرمجية ETag قويًا من عمود إصدار صف تزيده قاعدة البيانات مع كل تحديث. والتحديث عبارة مقارنة وتعيين واحدة، فلا يستطيع الفحص والكتابة التسابق.

```typescript
interface Product {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  version: number;
}

interface ProductStore {
  find(id: string): Promise<Product | undefined>;
  // UPDATE products SET ..., version = version + 1 WHERE id = $1 AND version = $2 RETURNING *
  updateIfVersion(id: string, expectedVersion: number, changes: Partial<Product>): Promise<Product | undefined>;
}

const etagFor = (p: Product): string => `"${p.version}"`;

function parseEtagList(header: string | null): string[] | "*" | undefined {
  if (header === null) return undefined;
  if (header.trim() === "*") return "*";
  return header.split(",").map((tag) => tag.trim()).filter(Boolean);
}

const stripWeak = (tag: string): string => (tag.startsWith("W/") ? tag.slice(2) : tag);

function problem(status: number, title: string, detail: string): Response {
  return Response.json(
    { type: `https://api.example.com/problems/${status}`, title, status, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

export async function getProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const product = await store.find(id);
  if (!product) return problem(404, "Product not found", id);

  const etag = etagFor(product);
  const ifNoneMatch = parseEtagList(request.headers.get("if-none-match"));
  // Weak comparison for If-None-Match.
  if (ifNoneMatch === "*" || ifNoneMatch?.some((tag) => stripWeak(tag) === etag)) {
    return new Response(null, { status: 304, headers: { etag, "cache-control": "private, no-cache" } });
  }
  const { version: _version, ...body } = product;
  return Response.json(body, { headers: { etag, "cache-control": "private, no-cache" } });
}

export async function patchProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const ifMatch = parseEtagList(request.headers.get("if-match"));
  if (ifMatch === undefined) {
    return problem(428, "Precondition required", "Send If-Match with the ETag you last read.");
  }

  const current = await store.find(id);
  if (!current) return problem(404, "Product not found", id);

  // Strong comparison for If-Match: weak tags never match.
  const matches = ifMatch === "*" || ifMatch.some((tag) => !tag.startsWith("W/") && tag === etagFor(current));
  if (!matches) {
    return problem(412, "Precondition failed", `Product changed; current ETag is ${etagFor(current)}.`);
  }

  const changes = (await request.json()) as Pick<Partial<Product>, "name" | "description" | "priceCents">;
  const updated = await store.updateIfVersion(id, current.version, changes);
  if (!updated) {
    // Someone wrote between our read and our update.
    return problem(412, "Precondition failed", "Product changed during the update.");
  }
  const { version: _version, ...body } = updated;
  return Response.json(body, { headers: { etag: etagFor(updated) } });
}
```

وعلى العميل، التحرير حلقة قراءة وتعديل وكتابة. وعند `412`، تعيد وحدة التحكم الجلب وتعيد تطبيق تغيير المستخدم إن لم يتعارض، أو تُظهر الإصدارين إن تعارض.

```typescript
interface ProductView { id: string; name: string; description: string; priceCents: number }

async function editProduct(
  id: string,
  change: (current: ProductView) => Partial<ProductView> | "conflict",
  maxAttempts = 3,
): Promise<ProductView> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const read = await fetch(`https://api.example.com/v1/products/${id}`);
    const etag = read.headers.get("etag");
    if (!read.ok || etag === null) throw new Error(`Cannot read product ${id}: ${read.status}`);
    const current = (await read.json()) as ProductView;

    const patch = change(current);
    if (patch === "conflict") throw new Error("Change conflicts with a newer edit; ask the user.");

    const write = await fetch(`https://api.example.com/v1/products/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", "if-match": etag },
      body: JSON.stringify(patch),
    });
    if (write.status === 412) continue; // someone else won; try again on fresh data
    if (!write.ok) throw new Error(`Update failed: ${write.status}`);
    return (await write.json()) as ProductView;
  }
  throw new Error(`Product ${id} kept changing; gave up after ${maxAttempts} attempts`);
}

// Ben's typo fix: safe to reapply on any version.
await editProduct("P-1001", () => ({ description: "Organic cotton crew-neck tee" }));
```

الاستدعاء الراجع `change` هو حيث يقرر العمل ما يعنيه التعارض. يمكن إعادة تطبيق إصلاح وصف على أي إصدار أحدث. وتغيير سعر محسوب من السعر القديم («ناقص 10 بالمئة») ينبغي أن يُعاد حسابه من الطازج، أو يُعاد إلى المستخدم.

## متى تستخدمه

- يستطيع عدة مستخدمين، أو مهام، أو أنظمة تحديث المورد نفسه، وفقد تحديث بصمت سيكون ضارًا.
- يستطلع العملاء أو ينعشون موارد تتغير أقل بكثير مما تُقرأ.
- تريد أن تعيد المتصفحات، أو شبكات CDN (شبكات توصيل المحتوى)، أو الوكلاء العكسيون التحقق من الاستجابات المخزنة برخص.
- يحرر المستخدمون البيانات في جلسات طويلة العمر حيث الأقفال المتشائمة غير عملية.
- ينشئ العملاء موارد بمعرّفات يختارها العميل ويجب ألا يكتب بعضهم فوق بعض (`If-None-Match: *`).
- قد تُستأنف التنزيلات الكبيرة ويجب ألا تخلط الإصدارات (`If-Range`).

## متى لا تستخدمه

- الموارد إلحاقية فقط أو غير قابلة للتغيير فعليًا. يفعل رابط بإصدار مع عمر ذاكرة مؤقتة طويل أفضل من إعادة التحقق.
- الكتابات زيادات تبديلية، مثل «أضف 5 إلى العداد». تتجنب عملية ذرية على جانب الخادم التعارضات تمامًا.
- التنافس دائم وعالٍ، فستفشل معظم الكتابات وتعيد المحاولة. سلسل الكتابات عبر طابور أو أعد تصميم المورد.
- التمثيل رخيص وصغير ومسار الكتابة يستخدم أصلًا فحوص تعارض على مستوى النطاق. تضيف الترويسات مراسم بلا فائدة.
- تحتاج جعل إعادات محاولة الطلب نفسه آمنة. هذه مهمة [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/)؛ يكتشف الشرط المسبق التغييرات المتزامنة من الآخرين، لا تكرارات طلبك أنت.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمنع التحديثات المفقودة دون أقفال على جانب الخادم | يجب أن يخزن العملاء المتحققات ويرسلوها، ويعالجوا `412` |
| توفر استجابات `304` عرض النطاق وعمل التسلسل | لا يزال الخادم يجري بحثًا لحساب ETag الحالي |
| يعمل مع ذاكرات HTTP المؤقتة القياسية والمتصفحات | قد تكون ETags المحسوبة بتجزئة الاستجابات الكاملة مكلفة |
| يستخدم ترويسات قياسية تفهمها الأدوات والمكتبات | دلالات الضعيف مقابل القوي سهلة الخطأ |
| يجعل التعارضات صريحة وقابلة للاستعادة | تحت التنافس الشديد، تهدر حلقات إعادة المحاولة العمل |

التوتر المحوري بين التزامن والجهد. تدع الشروط المسبقة المتفائلة الجميع يعملون بالتوازي ولا يدفعون إلا حين يحدث تعارض، لكنها تدفع معالجة التعارض إلى العميل، الذي يجب أن يعيد الجلب ويقرر كيف يدمج. واشتراط `If-Match` مع `428` يجعل الحماية شاملة، بكلفة رفض العملاء الساذجين. ولمعظم الواجهات البرمجية التجارية تستحق تلك المقايضة: `412` واضح أفضل بكثير من كتابة فوقية صامتة.

## ملاحظات التنفيذ

- **اشتق ETags من الإصدارات، لا التجزئات، حين تستطيع.** عمود الإصدار أو عداد المراجعات مجاني القراءة ويتغير بالضبط حين تتغير البيانات. وتجزئة الجسم المسلسل تعمل لأي مورد لكنها تكلّف المعالج في كل طلب.
- **اجعل الفحص والكتابة ذريين.** فحص ETag ثم التحديث في خطوتين منفصلتين يترك سباقًا. استخدم `UPDATE ... WHERE version = ?` شرطيًا، أو مقارنة وتعيينًا، أو معاملة.
- **تنتمي ETags إلى التمثيلات.** تحتاج الترميزات، أو اللغات، أو اختيارات حقول [الاستجابة الجزئية](../الاستجابة-الجزئية/) المختلفة للمورد نفسه ETags مختلفة. وتعالج ETags الضعيفة أو لاحقة لكل متغير هذا.
- **أعد ETag الجديد مع كل كتابة ناجحة،** حتى يستطيع العميل تسلسل التحرير التالي دون قراءة.
- **استخدم تفاصيل المشكلة لـ`412` و`428`.** ضمّن ETag الحالي أو رابطًا إلى الحالة الحالية، حتى يستطيع العميل التعافي. انظر [تفاصيل المشكلة](../تفاصيل-المشكلة/).
- **انتبه للوسطاء.** تغيّر بعض الوكلاء وطبقات الضغط ETags أو تضعفها. اختبر عبر CDN والبوابة الحقيقيين لديك.
- **للواجهات البرمجية بـgRPC وغير HTTP،** ضع حقل `etag` على المورد واقبله في طلبات التحديث والحذف، كما يصف AIP-154.
- **اختبر السباق.** كاتبان متزامنان بـETag نفسه: يجب أن ينجح واحد بالضبط.

## استخدامات معروفة

- يستخدم كل متصفح ويب رئيسي وكل ذاكرة HTTP مؤقتة `If-None-Match` و`If-Modified-Since` لإعادة التحقق من الاستجابات المخزنة.
- تعيد واجهة GitHub البرمجية REST وسوم ETag ولا تحتسب استجابات `304` للطلبات الشرطية ضمن حد المعدل الأساسي، كما يشرح دليل أفضل ممارساتها.
- يستخدم Kubernetes `resourceVersion` للتزامن المتفائل في التحديثات، معيدًا تعارضًا حين يكون الإصدار قديمًا.
- تكشف واجهات Google Cloud البرمجية حقول `etag` على الموارد وتقبلها في التعديلات، متبعة AIP-154.
- تدعم خوادم WebDAV ومخازن الكائنات مثل Amazon S3 القراءات والكتابات الشرطية بـETags.

## أنماط ذات صلة

- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): نمط تطبيقات المؤسسات الذي ينفذه هذا بمصطلحات HTTP.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): تقنية التزامن العامة تحته.
- [القيمة ذات الإصدار](../القيمة-ذات-الإصدار/): تاريخ الإصدارات لكل مفتاح الذي قد يحتفظ به خادم لإنتاج المتحققات.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل تكرار طلبك أنت آمنًا؛ ويحرس الشرط المسبق من الكتّاب الآخرين.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): ذاكرة مؤقتة على مستوى التطبيق؛ وتدع الطلبات الشرطية ذاكرات HTTP المؤقتة تبقى صحيحة دون واحدة.
- [الاستجابة الجزئية](../الاستجابة-الجزئية/): كل اختيار حقول تمثيل منفصل بـETag خاص.
- [تفاصيل المشكلة](../تفاصيل-المشكلة/): جسم جيد لاستجابات `412` و`428`.

## المراجع وقراءات إضافية

- R. Fielding وM. Nottingham وJ. Reschke (محررون)، RFC 9110، «HTTP Semantics»، IETF، 2022. يعرّف القسم 13 الطلبات الشرطية؛ ويعرّف القسم 8.8 المتحققات. <https://www.rfc-editor.org/rfc/rfc9110>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، RFC 9111، «HTTP Caching»، IETF، 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- M. Nottingham وR. Fielding، RFC 6585، «Additional HTTP Status Codes»، IETF، 2012. يعرّف `428 Precondition Required`. <https://www.rfc-editor.org/rfc/rfc6585>
- Google، «AIP-154: Resource freshness validation»، API Improvement Proposals. <https://google.aip.dev/154>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يصف Optimistic Offline Lock (بمساهمة David Rice).
- Olaf Zimmermann وMirko Stocker وDaniel Lübke وUwe Zdun وCesare Pautasso، *Patterns for API Design*، Addison-Wesley، 2022. يصف نمط Conditional Request. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- MDN Web Docs، «HTTP conditional requests». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests>
- GitHub، «Best practices for using the REST API»، GitHub Docs. <https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api>
- ويكيبيديا، «HTTP ETag». <https://en.wikipedia.org/wiki/HTTP_ETag>
