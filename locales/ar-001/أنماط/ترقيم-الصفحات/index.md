---
title: ترقيم الصفحات
slug: ترقيم-الصفحات
category: api-design
kind: pattern
summary: أعد مجموعة كبيرة في صفحات محدودة، مع رمز أو رابط يرسله العميل عائدًا لجلب الصفحة التالية، حتى لا يضطر أي جانب إلى حمل النتيجة كاملة دفعة واحدة.
aliases:
  - ترقيم الصفحات
  - الترقيم القائم على المؤشر
  - ترقيم المفاتيح
  - Pagination
  - Paging
  - Cursor-based pagination
  - Keyset pagination
tags:
  - api
  - http
  - performance
  - collections
related:
  - التصميم-الموجه-بالموارد
  - hateoas
  - الاستجابة-الجزئية
  - الطلب-المجمّع
  - تحديد-المعدل
  - المكرّر
  - الطلب-الشرطي
---
# ترقيم الصفحات

## ملخص

يقسم الترقيم نتيجة استدعاء سرد أو بحث إلى صفحات بحجم محدود. تحمل كل استجابة بنود صفحة واحدة وعلامة استمرار، عادةً رمز صفحة معتم أو رابط `next`، يرسلها العميل عائدة للحصول على الصفحة التالية. وإن أُحسن تنفيذه، يبقي أحجام الاستجابات وعمل قاعدة البيانات ثابتة مهما نمت المجموعة.

## أسماء أخرى

Paging. وللمتغيرات الرئيسية أسماؤها الخاصة: ترقيم الإزاحة (`?offset=200&limit=50`)، وترقيم رقم الصفحة (`?page=5`)، وترقيم المفاتيح أو البحث (المتابعة بعد آخر مفتاح شوهد)، وترقيم المؤشر (رمز معتم، يغلّف عادةً موضع مفتاح).

## الغرض

تحديد كلفة كل استجابة سرد للخادم والعميل كليهما، مع تمكين العميل من المشي في المجموعة كاملة بموثوقية، حتى وهي تتغير تحته.

## المشكلة

يكشف نظام مستودعات `GET /v1/warehouses/fra-1/stockMovements`. في الشهر الأول هناك 4,000 حركة وتعيدها النقطة كلها في 80 ملّي ثانية. وبعد سنة هناك 9 ملايين. تبني النقطة الآن مصفوفة JSON بحجم 2 غيغابايت، وتنفد ذاكرة الخادم تحت ثلاثة استدعاءات متزامنة، وتقضي قاعدة البيانات ثوانٍ في فرز صفوف لن يقرأها أحد، وتنتهي مهلة تطبيق الهاتف الذي لم يرد إلا «أحدث 20».

يضيف الفريق `?offset=&limit=`. تعود الذاكرة إلى حالها، لكن تظهر مشكلتان جديدتان. الصفحات العميقة بطيئة، لأن `OFFSET 8000000` يجعل قاعدة البيانات تقرأ ثمانية ملايين صف وتهملها. ومهمة تصدير ليلية تمشي في كل صفحة تبلّغ عن مكررات وفجوات: كلما أُدرجت حركة جديدة في رأس القائمة بينما المهمة في الصفحة 300، يزيح كل بند لاحق موضعًا واحدًا، فيُرى صف مرتين؛ ويجعل الحذف صفًا يختفي من المشي تمامًا.

المجموعة أكبر من أن تُعاد كاملة، والتقطيع الموضعي لمجموعة حية بطيء وخاطئ معًا.

## السياق والقوى المؤثرة

- **تنمو المجموعات بلا حد.** دالة سرد بلا حد للحجم قنبلة موقوتة، حتى لو كانت بيانات اليوم صغيرة.
- **يجب أن يكون حجم الاستجابة متوقعًا.** للخوادم، والوكلاء، وعملاء الهاتف كلها حدود ذاكرة ووقت.
- **يجب أن تبقى الصفحات العميقة رخيصة.** تصبح الاستعلامات القائمة على الإزاحة أبطأ خطيًا مع نمو الإزاحة.
- **تتغير البيانات أثناء المشي.** تزيح الإدراجات والحذوفات بين طلبات الصفحات المواضع.
- **يريد العملاء أشياء مختلفة.** تريد الواجهة الصفحة الأولى بسرعة؛ وتريد مهمة مزامنة كل بند مرة واحدة بالضبط؛ ويريد تقرير عددًا إجماليًا.
- **تغيير الترقيم لاحقًا كاسر.** تضيف إضافة الترقيم إلى دالة سرد كانت تعيد كل شيء اقتطاعًا صامتًا للنتائج للعملاء الحاليين.

## الحل

تقبل كل دالة سرد حجم صفحة مطلوبًا ورمز استمرار اختياريًا، وتعيد صفحة واحدة من النتائج زائد رمز الصفحة التالية. ويعني الرمز التالي الفارغ أو المفقود أن المشي اكتمل.

المشاركون:

- **حجم الصفحة**: الحد الأقصى الذي يطلبه العميل، محدودًا بحد أقصى للخادم. وقد يعيد الخادم بنودًا أقل، حتى صفرًا، دون أن يعني ذلك «النهاية».
- **رمز الصفحة**: نص معتم ينتجه الخادم ويمرره العميل عائدًا دون تغيير. داخليًا يشفّر عادةً موضع مفتاح (مفتاح الفرز والمعرّف الفريد لآخر بند معاد) زائد سياق كافٍ لرفض سوء الاستخدام.
- **رمز الصفحة التالية**: يُعاد مع كل صفحة؛ فارغًا حين لا توجد نتائج أخرى.
- **ترتيب فرز مستقر**: ترتيب كلي على البنود، مثل `(createTime, id)`، لا يتغير أثناء المشي. ودون فاصل تعادل فريد، قد تُتخطى البنود ذات مفاتيح الفرز المتساوية أو تتكرر.
- **عميل الترقيم**: كود يدور حتى يصبح الرمز فارغًا، كثيرًا مغلّفًا [المكرّر](../المكرّر/) أو مولّدًا غير متزامن.

الرموز المعتمة هي خيار التصميم المهم. لأن العملاء لا يستطيعون بناءها أو تفسيرها، يستطيع الخادم التحول من الإزاحات إلى المفاتيح، أو إضافة معرّف جزء، أو تغيير الترميز دون تغيير كاسر. ويتطلب AIP-158 لدى Google رموز صفحات معتمة، وتخبرك إرشادات Zalando للواجهات البرمجية RESTful بتفضيل الترقيم القائم على المؤشر على الترقيم القائم على الإزاحة.

يصلح ترقيم المفاتيح مشكلتي الإزاحة معًا. استعلام الصفحة التالية هو «البنود التي تُفرز بعد آخر بند أعدته»، الذي يجيبه فهرس مباشرة مهما عمق المشي، ولا يتأثر بالإدراجات أو الحذوفات الأبكر في الترتيب.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant A as List API
    participant D as Database
    C->>A: GET /stockMovements?pageSize=100
    A->>D: ORDER BY create_time DESC, id DESC LIMIT 101
    D-->>A: 101 rows
    A-->>C: 100 items, nextPageToken = token(last key)
    C->>A: GET /stockMovements?pageSize=100&pageToken=...
    A->>A: decode token, check filter matches
    A->>D: WHERE (create_time, id) < (last key) ... LIMIT 101
    D-->>A: 37 rows
    A-->>C: 37 items, nextPageToken = ""
```

يجلب الخادم صفًا واحدًا أكثر من حجم الصفحة ليعرف هل توجد صفحة أخرى دون استعلام عد منفصل. ويغلّف الرمز مفتاح آخر صف معاد. وفي الاستدعاء التالي يفك الخادم ترميزه، ويتحقق من أن العميل لم يغير المرشح منذ بدء المشي، ويتابع ببحث في الفهرس. وينهي الرمز الفارغ المشي.

## مثال

يشفّر الخادم موضع المفتاح وبصمة لمعاملات الاستعلام في رمز base64url. وإن حاول عميل إعادة استخدام رمز بمرشح مختلف، يحصل على `400` واضح بدلًا من نتائج خاطئة بصمت.

```typescript
import { createHash } from "node:crypto";

interface StockMovement {
  id: string;
  sku: string;
  quantityDelta: number;
  reason: "RECEIPT" | "PICK" | "ADJUSTMENT" | "RETURN";
  createTime: string; // ISO 8601
}

interface ListRequest {
  warehouse: string;
  sku?: string;
  pageSize?: number;
  pageToken?: string;
}

interface ListResponse {
  stockMovements: StockMovement[];
  nextPageToken: string;
}

interface PageCursor {
  v: 1;
  createTime: string;
  id: string;
  query: string; // fingerprint of filter parameters
}

interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export class InvalidPageTokenError extends Error {
  readonly status = 400;
}

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 500;

function fingerprint(request: ListRequest): string {
  return createHash("sha256")
    .update(JSON.stringify([request.warehouse, request.sku ?? null]))
    .digest("base64url")
    .slice(0, 16);
}

function encodeCursor(cursor: PageCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeCursor(token: string, expectedQuery: string): PageCursor {
  let cursor: PageCursor;
  try {
    cursor = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as PageCursor;
  } catch {
    throw new InvalidPageTokenError("Malformed page token");
  }
  if (cursor.v !== 1 || typeof cursor.id !== "string" || typeof cursor.createTime !== "string") {
    throw new InvalidPageTokenError("Unsupported page token");
  }
  if (cursor.query !== expectedQuery) {
    throw new InvalidPageTokenError("Page token does not match the request parameters");
  }
  return cursor;
}

export async function listStockMovements(db: Db, request: ListRequest): Promise<ListResponse> {
  const pageSize = Math.min(Math.max(request.pageSize ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const query = fingerprint(request);
  const after = request.pageToken ? decodeCursor(request.pageToken, query) : undefined;

  const params: unknown[] = [request.warehouse];
  let where = "warehouse = $1";
  if (request.sku) {
    params.push(request.sku);
    where += ` AND sku = $${params.length}`;
  }
  if (after) {
    params.push(after.createTime, after.id);
    where += ` AND (create_time, id) < ($${params.length - 1}, $${params.length})`;
  }
  params.push(pageSize + 1);

  const rows = await db.query<StockMovement>(
    `SELECT id, sku, quantity_delta AS "quantityDelta", reason, create_time AS "createTime"
       FROM stock_movements
      WHERE ${where}
      ORDER BY create_time DESC, id DESC
      LIMIT $${params.length}`,
    params,
  );

  const hasMore = rows.length > pageSize;
  const page = hasMore ? rows.slice(0, pageSize) : rows;
  const last = page.at(-1);

  return {
    stockMovements: page,
    nextPageToken: hasMore && last ? encodeCursor({ v: 1, createTime: last.createTime, id: last.id, query }) : "",
  };
}
```

يجعل الفهرس المركّب `(warehouse, create_time DESC, id DESC)` كل صفحة، الأولى أو العشرة آلاف، بحثًا واحدًا في الفهرس.

وعلى العميل، يخفي مولّد غير متزامن الحلقة فلا يفعل المستدعون إلا التكرار:

```typescript
async function* allStockMovements(
  baseUrl: string,
  warehouse: string,
  filter: { sku?: string } = {},
  signal?: AbortSignal,
): AsyncGenerator<StockMovement> {
  let pageToken = "";
  do {
    const url = new URL(`${baseUrl}/v1/warehouses/${warehouse}/stockMovements`);
    url.searchParams.set("pageSize", "500");
    if (filter.sku) url.searchParams.set("sku", filter.sku);
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`List failed: ${response.status}`);
    const page = (await response.json()) as ListResponse;

    yield* page.stockMovements;
    pageToken = page.nextPageToken;
  } while (pageToken);
}

// Usage: a nightly reconciliation that walks everything exactly once.
let netChange = 0;
for await (const movement of allStockMovements("https://inventory.example.com", "fra-1", { sku: "PALLET-EU" })) {
  netChange += movement.quantityDelta;
}
console.log(`Net change for PALLET-EU: ${netChange}`);
```

لاحظ شرط الحلقة: يتوقف العميل عند رمز فارغ، لا عند صفحة قصيرة أو فارغة أبدًا. وقد يعيد الخادم مشروعًا بنودًا أقل من المطلوب، مثلًا حين يزيل مرشح معظم الصفوف في نطاق ممسوح.

## متى تستخدمه

- أي دالة سرد أو بحث على مجموعة يمكن أن تنمو، وهي تقريبًا كلها. أضف الترقيم في الإصدار الأول، حتى لو كانت المجموعات الأولى صغيرة.
- يحتاج العملاء المشي في مجموعة كاملة بموثوقية، كما في مهام التصدير، والمزامنة، والتسوية.
- تُظهر الواجهة «حمّل المزيد» أو التمرير اللانهائي وتحتاج الصفحة الأولى بسرعة.
- تحتاج كمونًا وذاكرة متوقعين لكل طلب لضبط مهلات معقولة وميزانيات [تحديد المعدل](../تحديد-المعدل/).

## متى لا تستخدمه

- المجموعة صغيرة ومحدودة تصميمًا، مثل قائمة العملات المدعومة أو أيام الأسبوع. يضيف الترقيم احتكاكًا بلا مكسب.
- يحتاج المستخدمون فعلًا القفز إلى «الصفحة 47 من 120» في مجموعة بيانات مستقرة نادرة التغير؛ ترقيم الإزاحة أو رقم الصفحة مقبول هناك، بحد للعمق.
- يحتاج العميل لقطة متسقة من مجموعة بيانات ضخمة للتحليلات. مهمة تصدير تكتب ملفًا، أو لقطة قاعدة بيانات، أسرع وأكثر اتساقًا من ملايين استدعاءات الصفحات.
- يريد العميل بنودًا محددة يعرفها أصلًا بالمعرّف. استخدم Get بـ[الطلب المجمّع](../الطلب-المجمّع/) بدلًا من الترقيم عبر مرشح.
- يحتاج العميل تغذية متصلة بالتغييرات. يعيد الترقيم القراءة؛ ويدفع تدفق التغييرات أو خطاف الويب ما تغير فقط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كلفة ثابتة لكل صفحة بغض النظر عن حجم المجموعة | يجب أن يدور العملاء، وهذا كود أكثر من استدعاء واحد |
| تعطي رموز المفاتيح مشيًا مستقرًا تحت الإدراجات والحذوفات | لا وصول عشوائي إلى صفحات اعتباطية بالمؤشرات |
| تدع الرموز المعتمة الخادم يغير الاستراتيجية بحرية | الأعداد الإجمالية مكلفة وكثيرًا ما تُحذف |
| ذاكرة وحجم استجابة محدودان في كل مكان | ترتيبات الفرز محدودة بتلك المدعومة بالفهارس |
| ملاءمة طبيعية للواجهات المتدفقة والمزامنة التدريجية | المشي ليس لقطة؛ ولا تزال التحديثات المتزامنة قادرة على تحريك البنود |

التوتر المحوري بين المرونة للقارئ والاتساق للخادم. تعطي الإزاحات العملاء وصولًا عشوائيًا وأرقام صفحات سهلة، لكنها تكلّف أكثر كلما عمقت وتسيء التصرف حين تتحرك البيانات. والمؤشرات رخيصة ومستقرة، لكنها لا تذهب إلا إلى الأمام (أو الخلف) صفحة في كل مرة وتقيّد الفرز. للواجهات البرمجية العامة، اجعل الافتراضي رموز مؤشرات معتمة: إنها الخيار الوحيد الذي يترك مجالًا لتغيير رأيك، لأن الرمز المعتم يستطيع تغليف إزاحة اليوم ومفتاح غدًا.

## ملاحظات التنفيذ

- **اشحن الترقيم في الإصدار الأول.** تقتطع إضافته لاحقًا النتائج للعملاء الذين لا يعرفون أن يدوروا، وهذا تغيير كاسر. ويوضح AIP-158 لدى Google هذه النقطة صراحة.
- **عامل حجم الصفحة حدًا أقصى.** وثّق أن الصفحات قد تكون قصيرة وأن الرمز الفارغ وحده يعني النهاية.
- **اربط الرموز باستعلامها.** ارفض رمزًا مستخدمًا بمعاملات مرشح أو فرز مختلفة؛ والبصمة في المثال طريقة لذلك. وفكّر في توقيع الرموز أو تشفيرها حتى لا يستطيع العملاء تزوير المواضع أو قراءة المفاتيح الداخلية.
- **أعطِ الرموز انتهاءً حين تشير إلى حالة الخادم.** ينبغي أن تنتهي الرموز التي تغلّف معرّف لقطة أو جلسة بحث، وينبغي أن يخبر الخطأ العملاء بإعادة بدء المشي.
- **أضف دائمًا فاصل تعادل فريدًا إلى الفرز.** يتخطى الفرز على `createTime` وحده البنود ذات الطوابع الزمنية المتساوية أو يكررها.
- **اجعل الأعداد الإجمالية اختيارية.** عد تسعة ملايين صف يكلّف أكثر من إعادة صفحة. قدّم تقديرًا أو دالة عد منفصلة إن احتاجها العملاء.
- **اكشف الروابط أيضًا.** تدع ترويسات `Link` في HTTP بـ`rel="next"` ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)) العملاء العامين يرقّمون دون معرفة أسماء معاملاتك؛ انظر [HATEOAS](../hateoas/).
- **اجمعه مع اختيار الحقول.** لا تزال الصفحات الكبيرة من البنود الكبيرة كبيرة؛ يدع [الاستجابة الجزئية](../الاستجابة-الجزئية/) العملاء يطلبون حقولًا أقل لكل بند.
- **اختبر مع كتابات متزامنة.** أدرج صفوفًا واحذفها بين جلب الصفحات في اختبار تكامل وأكّد أن كل بند باقٍ يُرى مرة واحدة بالضبط.

## استخدامات معروفة

- تستخدم واجهات Google Cloud البرمجية `page_size`، و`page_token`، و`next_page_token` بشكل موحد، كما يحدد AIP-158.
- تستخدم واجهة Stripe البرمجية `limit` مع معرّفات الكائنات `starting_after` و`ending_before`، على طراز المفاتيح، وتعيد `has_more`.
- تعيد واجهة GitHub البرمجية REST ترويسات `Link` بعلاقات `next`، و`prev`، و`first`، و`last`، وتستخدم المؤشرات في بعض النقاط.
- تعرّف GraphQL Cursor Connections Specification، من مشروع Relay، كلًّا من `first`، و`after`، و`edges`، و`pageInfo` للترقيم بالمؤشر في مخططات GraphQL.
- تدعم واجهة Kubernetes البرمجية استدعاءات سرد مقسمة عبر `limit` ورمز `continue` معتم.

## أنماط ذات صلة

- [التصميم الموجه بالموارد](../التصميم-الموجه-بالموارد/): يعرّف دالة السرد القياسية التي يكملها الترقيم.
- [HATEOAS](../hateoas/): روابط `next` صيغة الوسائط التشعبية لرمز الصفحة.
- [الاستجابة الجزئية](../الاستجابة-الجزئية/): يقلل حجم كل بند، بينما يقلل الترقيم عدد البنود.
- [الطلب المجمّع](../الطلب-المجمّع/): يجلب بنودًا معروفة بالمعرّف في استدعاء واحد؛ ويمشي الترقيم في بنود مجهولة بالمرشح.
- [تحديد المعدل](../تحديد-المعدل/): تجعل الصفحات المحدودة كلفة كل طلب متوقعة بما يكفي لوضع ميزانية.
- [المكرّر](../المكرّر/): التجريد على جانب العميل الذي يخفي حلقة الصفحات.
- [الطلب الشرطي](../الطلب-الشرطي/): يدع العملاء يعيدون فحص صفحة أولى برخص بـ`If-None-Match`.

## المراجع وقراءات إضافية

- Google، «AIP-158: Pagination»، API Improvement Proposals. <https://google.aip.dev/158>
- Zalando، «RESTful API and Event Guidelines»، القسم الخاص بالترقيم. <https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann وMirko Stocker وDaniel Lübke وUwe Zdun وCesare Pautasso، *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*، Addison-Wesley، 2022. يتضمن نمط Pagination بمتغيراته. <https://api-patterns.org/>
- JJ Geewax، *API Design Patterns*، Manning، 2021. <https://www.manning.com/books/api-design-patterns>
- Markus Winand، «We need tool support for keyset pagination»، Use The Index, Luke. <https://use-the-index-luke.com/no-offset>
- Mark Nottingham، «Web Linking»، RFC 8288، IETF، 2017. <https://www.rfc-editor.org/rfc/rfc8288>
- GitHub Docs، «Using pagination in the REST API». <https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api>
- مرجع Stripe API، «Pagination». <https://docs.stripe.com/api/pagination>
- Relay، «GraphQL Cursor Connections Specification». <https://relay.dev/graphql/connections.htm>
- ويكيبيديا، «Pagination». <https://en.wikipedia.org/wiki/Pagination>
