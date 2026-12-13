---
title: التصميم الموجه بالموارد
slug: التصميم-الموجه-بالموارد
category: api-design
kind: pattern
summary: مذج الواجهة البرمجية هرميةً من الموارد المسمّاة تُعالج عبر مجموعة صغيرة موحدة من الدوال القياسية، بدلًا من قائمة متنامية من الإجراءات المفصّلة.
aliases:
  - التصميم الموجه بالموارد
  - المعمارية الموجهة بالموارد
  - ROA
  - تصميم الواجهات البرمجية القائم على الموارد
  - Resource-Oriented Design
  - Resource-Oriented Architecture
  - Resource-based API design
tags:
  - rest
  - http
  - api
  - naming
related:
  - hateoas
  - ترقيم-الصفحات
  - العملية-طويلة-الأمد
  - إصدارات-واجهة-برمجة-التطبيقات
  - الطلب-الشرطي
  - الاستجابة-الجزئية
  - استدعاء-الإجراء-البعيد
  - التصميم-بأولوية-واجهة-برمجة-التطبيقات
---
# التصميم الموجه بالموارد

## ملخص

يمذج التصميم الموجه بالموارد الواجهة البرمجية مجموعةً من الأسماء (الموارد) مرتبة في هرمية، لكلٍّ منها اسم مستقر، ويعمل عليها عبر مجموعة صغيرة موحدة من الدوال القياسية: الجلب، والسرد، والإنشاء، والتحديث، والحذف. ويصبح السلوك الذي لا يلائم تلك الدوال دالة مخصصة مسمّاة بعناية على مورد. والنتيجة واجهة برمجية يستطيع العملاء تعلّمها مرة ثم التنبؤ بها، لأن كل مورد يتصرف بالطريقة نفسها.

## أسماء أخرى

المعمارية الموجهة بالموارد (Resource-Oriented Architecture أو ROA)، الاسم الذي أعطاه إياها Leonard Richardson وSam Ruby في *RESTful Web Services*. وتقول فرق كثيرة ببساطة تصميم «قائم على الموارد» أو «RESTful»، وإن كان التوجه بالموارد لا يتطلب كل قيود REST.

## الغرض

إعطاء كل مفهوم نطاق مهم اسمًا مستقرًا قابلًا للعنونة، وجعل العمليات عليه موحدة، حتى ينمو سطح الواجهة البرمجية مع عدد المفاهيم لا مع عدد حالات الاستخدام.

## المشكلة

تخيّل واجهة برمجية لإدارة الطلبات نمت نقطةً في كل مرة. كان للإصدار الأول `POST /createOrder` و`POST /getOrderById`. واحتاج فريق الهاتف `POST /getOrdersForCustomer`، ثم `POST /getRecentOrdersForCustomerWithItems`. وطلب فريق التنفيذ `POST /markOrderShipped` و`POST /updateOrderAddress`. واحتاج الدعم `POST /cancelOrderAndRefund`، الذي لم يستطع أحد استدعاءه مرتين بأمان. وبعد سنتين للواجهة البرمجية 140 عملية، لكلٍّ منها شكل طلبها الخاص، وأعراف أخطائها الخاصة، وفكرتها الخاصة عن شكل معرّف الطلب.

يجب على كل عميل جديد قراءة القائمة كاملة. ولا تستطيع الذاكرات المؤقتة المساعدة لأن كل استدعاء `POST`. ولا تستطيع البوابات تطبيق سياسات مثل «تُعاد محاولة القراءات، ولا تُعاد الكتابات» لأن دالة HTTP لا تقول شيئًا. وتُكتب قواعد التخويل لكل نقطة، فيتخطى `getRecentOrdersForCustomerWithItems` بهدوء فحص مستأجر يملكه `getOrderById`. ولا يستطيع أحد الإجابة عن «ما كل الأشياء التي تستطيع فعلها بطلب؟» دون البحث في الكود.

هذا أسلوب [الاستدعاء الإجرائي البعيد](https://en.wikipedia.org/wiki/Remote_procedure_call) مأخوذًا إلى نهايته الطبيعية. كانت كل عملية منطقية بمعزل؛ والمجموع واجهة برمجية بلا شكل.

## السياق والقوى المؤثرة

- **العملاء أكثر من الخوادم.** يدفع كل فريق عميل ثمن كل شذوذ في الواجهة البرمجية، بكل لغة، إلى الأبد.
- **تظل حالات الاستخدام تصل.** إن كانت كل حالة استخدام جديدة تعني عملية جديدة، ينمو السطح بلا حد.
- **للنطاق بنية طبيعية.** للمتاجر طلبات، وللطلبات بنود أسطر. ويفكر المستخدمون أصلًا بتلك الأسماء.
- **تفهم البنية التحتية دلالات HTTP.** تعامل الذاكرات المؤقتة، والوكلاء، والبوابات، ومكتبات إعادة المحاولة `GET`، و`PUT`، و`DELETE` بشكل مختلف عن `POST`، لكن فقط إن استخدمتها كما يُقصد.
- **بعض العمليات ليست تحديثات بيانات.** يحمل «ألغِ هذا الطلب» أو «أرسل هذه الفاتورة» معنى عمل يخفيه تحديث حقل عادي.
- **تعيش الأسماء أطول من التنفيذات.** تنكسر المعرّفات التي تسرّب مفاتيح قاعدة البيانات أو حدود الخدمات حين تتغير تلك.

## الحل

صمّم الأسماء أولًا، ثم دع مفردات ثابتة من الأفعال تعمل عليها.

1. **حدد الموارد.** المورد أي شيء مهم بما يكفي ليكون له اسمه الخاص: متجر، أو طلب، أو بند سطر، أو شحنة. جمّعها في مجموعات ورتبها في هرمية تعكس الملكية، مثلًا `stores/{store}/orders/{order}`.
2. **أعطِ كل مورد اسمًا مستقرًا.** تسمّي API Improvement Proposals لدى Google هذا اسم المورد: مسار [معرّف موارد موحد](https://en.wikipedia.org/wiki/Uniform_Resource_Identifier) نسبي مكون من معرّفات مجموعات ومعرّفات موارد متناوبة. والاسم هوية المورد في كل طلب، واستجابة، وسطر سجل، وفحص صلاحية.
3. **طبّق الدوال القياسية.** تتعيّن Get، وList، وCreate، وUpdate، وDelete إلى `GET` في HTTP، و`GET` على مجموعة، و`POST`، و`PATCH`، و`DELETE`. ولها أشكال طلب واستجابة موحدة عبر كل مورد، وهذا هو المقصود: حالما يستطيع عميل سرد الطلبات، يستطيع سرد الشحنات.
4. **استخدم الدوال المخصصة باقتصاد.** حين يكون لعملية معنى يتجاوز تحديث حقل (الإلغاء، والأرشفة، والنقل)، اكشفها دالة مخصصة على المورد، عرفًا `POST /v1/stores/berlin/orders/o-123:cancel`. والدوال المخصصة مخرج الطوارئ، لا الافتراضي.
5. **أبقِ التمثيلات متسقة.** يعيد المورد نفسه الشكل نفسه من Get، وList، وCreate، وUpdate، بما في ذلك الحقول للإخراج فقط مثل `createTime` و`etag`.

المشاركون:

- **المورد**: مفهوم نطاق باسم، ومخطط، ودورة حياة.
- **المجموعة**: مجموعة مسمّاة من موارد من نوع واحد، هدف List وCreate.
- **اسم المورد**: المعرّف الهرمي المستقر.
- **الدوال القياسية**: العمليات الموحدة التي يدعمها كل مورد حيث تكون منطقية.
- **الدوال المخصصة**: عمليات مسمّاة محددة النطاق بالمورد للسلوك الذي لا تستطيع الدوال القياسية التعبير عنه.

هذا قريب من أسلوب [REST](https://en.wikipedia.org/wiki/REST) المعماري الذي وصفه Roy Fielding، لكنه أضيق. التصميم الموجه بالموارد يتعلق بالنمذجة والتسمية. والتنقل المدفوع بالوسائط التشعبية، القيد الذي يضيفه REST فوقه، قرار منفصل يغطيه [HATEOAS](../hateoas/).

## البنية

```mermaid
flowchart TD
    Client["API client"] -->|"GET, POST, PATCH, DELETE"| API["Resource API"]
    API --> Stores["stores (collection)"]
    Stores --> Store["stores/berlin"]
    Store --> Orders["stores/berlin/orders (collection)"]
    Orders --> Order["stores/berlin/orders/o-123"]
    Order --> Items[".../orders/o-123/lineItems (collection)"]
    Order -.->|"POST ...:cancel"| Cancel["custom method: cancel"]
```

لا يستدعي العميل أبدًا «عملية»؛ بل يعنون موردًا بالاسم ويطبق دالة. وتجلس المجموعات على كل مستوى من الهرمية، فتستهدف List وCreate دائمًا مجموعة وتستهدف Get، وUpdate، وDelete دائمًا موردًا واحدًا. والحافة المنقطة دالة مخصصة: لا تزال معنونة عبر اسم المورد، ولا تزال `POST`، لكن بفعل يحمل معنى عمل. ولأن الشكل منتظم، تستطيع بوابة اشتقاق نطاقات التخويل، وحدود المعدل، وإدخالات التدقيق من المسار والدالة وحدهما.

## مثال

النطاق بائع تجزئة متعدد المتاجر. تنتمي الطلبات إلى المتاجر، وتكشف الواجهة البرمجية الدوال القياسية الخمس زائد دالة مخصصة `cancel`. ويستخدم المعالج النوعين القياسيين على الويب `Request` و`Response`، فيعمل على أي بيئة تشغيل JavaScript حديثة.

```typescript
type OrderState = "DRAFT" | "SUBMITTED" | "SHIPPED" | "CANCELED";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  name: string; // "stores/{store}/orders/{order}", output only
  customer: string; // "customers/{customer}"
  lineItems: LineItem[];
  state: OrderState; // changed only through methods, never patched directly
  createTime: string; // output only
  updateTime: string; // output only
  etag: string; // output only
}

interface OrderStore {
  get(name: string): Promise<Order | undefined>;
  list(parent: string, pageSize: number, pageToken?: string): Promise<{ orders: Order[]; nextPageToken: string }>;
  insert(order: Order): Promise<Order>;
  replace(order: Order, expectedEtag: string): Promise<Order>;
  remove(name: string): Promise<boolean>;
}

const ORDER_NAME = /^stores\/([a-z0-9-]{1,63})\/orders\/([a-z0-9-]{1,63})$/;
const STORE_NAME = /^stores\/([a-z0-9-]{1,63})$/;
const MUTABLE_FIELDS = new Set(["customer", "lineItems"]);

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function notFound(name: string): Response {
  return json(404, { error: { code: 404, status: "NOT_FOUND", message: `${name} not found` } });
}

export function createOrdersApi(store: OrderStore, newId: () => string, now: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/v1\//, "");
    const [resourcePath, customMethod] = path.split(":");

    // Custom method: POST /v1/stores/{store}/orders/{order}:cancel
    if (customMethod === "cancel" && request.method === "POST" && ORDER_NAME.test(resourcePath)) {
      const order = await store.get(resourcePath);
      if (!order) return notFound(resourcePath);
      if (order.state === "SHIPPED") {
        return json(409, { error: { code: 409, status: "FAILED_PRECONDITION", message: "Shipped orders cannot be canceled" } });
      }
      if (order.state === "CANCELED") return json(200, order); // safe to call twice
      const canceled = { ...order, state: "CANCELED" as const, updateTime: now().toISOString() };
      return json(200, await store.replace(canceled, order.etag));
    }
    if (customMethod !== undefined) return json(404, { error: { code: 404, status: "NOT_FOUND", message: "Unknown method" } });

    // Collection: stores/{store}/orders
    if (resourcePath.endsWith("/orders") && STORE_NAME.test(resourcePath.slice(0, -"/orders".length))) {
      const parent = resourcePath.slice(0, -"/orders".length);
      if (request.method === "GET") {
        const pageSize = Math.min(Number(url.searchParams.get("pageSize") ?? 50) || 50, 200);
        const pageToken = url.searchParams.get("pageToken") ?? undefined;
        return json(200, await store.list(parent, pageSize, pageToken));
      }
      if (request.method === "POST") {
        const input = (await request.json()) as Pick<Order, "customer" | "lineItems">;
        const timestamp = now().toISOString();
        const created = await store.insert({
          name: `${parent}/orders/${newId()}`,
          customer: input.customer,
          lineItems: input.lineItems,
          state: "DRAFT",
          createTime: timestamp,
          updateTime: timestamp,
          etag: "",
        });
        return json(201, created);
      }
      return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }

    // Single resource: stores/{store}/orders/{order}
    if (!ORDER_NAME.test(resourcePath)) return notFound(resourcePath);
    const existing = await store.get(resourcePath);

    switch (request.method) {
      case "GET":
        return existing ? json(200, existing) : notFound(resourcePath);
      case "PATCH": {
        if (!existing) return notFound(resourcePath);
        const patch = (await request.json()) as Partial<Order>;
        const mask = (url.searchParams.get("updateMask") ?? "").split(",").filter(Boolean);
        const rejected = mask.filter((field) => !MUTABLE_FIELDS.has(field));
        if (mask.length === 0 || rejected.length > 0) {
          return json(400, { error: { code: 400, status: "INVALID_ARGUMENT", message: `Cannot update: ${rejected.join(", ") || "empty mask"}` } });
        }
        const updated: Order = { ...existing, updateTime: now().toISOString() };
        if (mask.includes("customer") && patch.customer) updated.customer = patch.customer;
        if (mask.includes("lineItems") && patch.lineItems) updated.lineItems = patch.lineItems;
        return json(200, await store.replace(updated, request.headers.get("if-match") ?? existing.etag));
      }
      case "DELETE":
        return (await store.remove(resourcePath)) ? new Response(null, { status: 204 }) : notFound(resourcePath);
      default:
        return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }
  };
}
```

يرى العميل سطحًا منتظمًا ويستطيع كتابة مساعد عام واحد لكل نوع مورد:

```typescript
const api = "https://retail.example.com/v1";

async function getResource<T>(name: string): Promise<T> {
  const response = await fetch(`${api}/${name}`);
  if (!response.ok) throw new Error(`GET ${name} failed with ${response.status}`);
  return (await response.json()) as T;
}

const order = await getResource<Order>("stores/berlin/orders/o-123");

await fetch(`${api}/${order.name}?updateMask=lineItems`, {
  method: "PATCH",
  headers: { "content-type": "application/json", "if-match": order.etag },
  body: JSON.stringify({ lineItems: [...order.lineItems, { sku: "MUG-01", quantity: 2, unitPriceCents: 1200 }] }),
});

await fetch(`${api}/${order.name}:cancel`, { method: "POST" });
```

ثلاثة اختيارات تستحق الملاحظة. الحقل `state` ليس في القائمة المسموح بها لقناع التحديث، فالطريقة الوحيدة للإلغاء الدالة `cancel`، التي تفرض قاعدة العمل الخاصة بالطلبات المشحونة. والحقل `name` هو المعرّف في كل مكان، فلا يجمّع العميل أبدًا الروابط من حقول معرّفات منفصلة. ودالة السرد تقبل أصلًا `pageSize` و`pageToken`، لأن كل مجموعة تنمو في النهاية؛ انظر [ترقيم الصفحات](../ترقيم-الصفحات/).

## متى تستخدمه

- تصمم واجهة برمجية عامة أو عابرة للفرق سيستهلكها عملاء كثيرون على مدى سنوات.
- للنطاق أسماء واضحة بدورات حياة: الحسابات، والطلبات، والمستندات، والأجهزة، والمهام.
- تريد أن تعمل الأدوات العامة (مولّدات العملاء، والبوابات، ومحركات السياسات، وسجلات التدقيق) عبر الواجهة البرمجية كاملة من المسار والدالة وحدهما.
- تريد أن تعمل ذاكرات HTTP المؤقتة، والطلبات الشرطية، وإعادات المحاولة الآمنة للدوال عديمة التكرار دون حالات خاصة.
- تساهم عدة فرق بنقاط وتحتاج مفردات تصميم مشتركة تبقيها متسقة.

## متى لا تستخدمه

- التفاعل في جوهره حساب بلا حالة دائمة، مثل «ترجم هذا النص» أو «قيّم هذه الصورة». دالة واحدة على طراز RPC أصدق من اختراع مورد زائف.
- تحتاج بروتوكولًا متدفقًا ثنائي الاتجاه مثل خادم ألعاب أو محرر تعاوني؛ تلائم التصاميم الموجهة بالرسائل أفضل.
- الواجهة البرمجية رابط خاص كثير الحديث بين خدمتين يملكهما فريق واحد، تُنشران معًا. قد يكون إطار RPC بعقب مولّدة أبسط، ويصف [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/) ذلك الأسلوب.
- يحتاج العملاء جلب رسوم بيانية متداخلة بعمق من البيانات في رحلة واحدة وأنت تتحكم في الطرفين؛ قد تخدمهم لغة استعلام أفضل من قراءات موارد كثيرة.
- ستعكس «الموارد» مجرد جداول قاعدة البيانات. ينبغي أن يتبع تصميم الموارد النطاق، لا المخطط، وإن لم تستطع تسمية مفاهيم النطاق بعد، فانتظر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| سطح صغير متوقع: تعلّم موردًا واحدًا، تعرفها كلها | تبدو بعض العمليات مقسورة حين تُعصر في CRUD (الإنشاء، والقراءة، والتحديث، والحذف) |
| تعمل بنية HTTP التحتية (الذاكرات المؤقتة، والوكلاء، وإعادات المحاولة) كما صُممت | قد يتطلب جلب البيانات المترابطة رحلات كثيرة دون ميزات إضافية |
| تجعل الأسماء المستقرة الصلاحيات، والتسجيل، والتدقيق موحدة | اختيار الهرمية باب باتجاه واحد؛ ونقل مورد لاحقًا يكسر الأسماء |
| يتوسع مع مفاهيم النطاق، لا مع حالات الاستخدام | يتطلب جهد نمذجة مقدمًا ومراجعة تصميم |
| تصبح مكتبات العملاء والأدوات العامة ممكنة | قد تزحف الدوال المخصصة عائدة وتعيد فوضى RPC |

التوتر المحوري بين التوحيد والتعبيرية. تجعل الدوال القياسية الواجهة البرمجية متوقعة، لكن النطاق مليء بالأفعال، وإجبار «وافق على القرض» على `PATCH {status: APPROVED}` يخفي القواعد ويدعو إلى انتقالات غير صالحة. والحل الموثوق إبقاء انتقالات الحالة ذات قواعد العمل خلف دوال مخصصة (أو نمذجة الإجراء نفسه موردًا، مثل مجموعة `approvals`)، واستخدام الدوال القياسية لكل ما عدا ذلك. وإن كانت أكثر من دالة من كل خمس تقريبًا مخصصة، أعد النظر في نموذج الموارد بدلًا من إضافة أفعال أكثر.

## ملاحظات التنفيذ

- **سمّ الموارد بمعرّفات مجموعات بصيغة الجمع وحقول lowerCamelCase.** اختر عرفًا واحدًا وافرضه بمدقق؛ ومدقق Google AIP مثال على فعل ذلك تلقائيًا.
- **أبقِ الهرمية ضحلة.** مستويان أو ثلاثة نموذجي. يجعل التداخل العميق الأسماء طويلة والنقل مؤلمًا. والمورد ذو عدة مالكين محتملين ينتمي عادةً إلى المستوى الأعلى بحقل مرجع.
- **اجعل الأسماء معتمة للعملاء خارج نمطها الموثّق.** ينبغي أن يخزّن العملاء `name` ويمرروه، لا أن يحللوا مفاتيح قاعدة البيانات منه.
- **افصل الحقول للإخراج فقط.** تجاهل الكتابات إلى `createTime`، و`etag`، و`state` أو ارفضها، ووثّق أيها أي.
- **استخدم أقنعة الحقول أو JSON Merge Patch للتحديثات.** يحذف `PUT` الذي يستبدل المورد كاملًا حقولًا لا تعرفها العملاء الأقدم.
- **ادعم التزامن المتفائل.** أعد `etag` واحترم `If-Match` في الكتابات؛ انظر [الطلب الشرطي](../الطلب-الشرطي/).
- **أعد العمل طويل الأمد موردًا أيضًا.** حين يستغرق Create أو دالة مخصصة دقائق، أعد مورد عملية؛ انظر [العملية طويلة الأمد](../العملية-طويلة-الأمد/).
- **اختبر الشكل، لا السلوك فقط.** تلتقط اختبارات العقود التي تؤكد أن كل مجموعة تدعم List بالترقيم وأن كل مورد يعيد التمثيل نفسه من Get وUpdate الانجراف مبكرًا.

## استخدامات معروفة

- تتبع واجهات Google Cloud البرمجية التصميم الموجه بالموارد في كل مكان، موثّقًا في Google API Design Guide وAPI Improvement Proposals (AIP-121 وAIP-122).
- تُنظم واجهة Kubernetes البرمجية موارد مسمّاة ذات إصدارات في فضاءات أسماء، تُعالج بأفعال موحدة (get، وlist، وwatch، وcreate، وupdate، وpatch، وdelete).
- تكشف واجهة GitHub البرمجية REST المستودعات، والمسائل، وطلبات السحب موارد متداخلة.
- يعنون Azure Resource Manager لدى Microsoft كل شيء عبر معرّفات موارد هرمية تحت الاشتراكات ومجموعات الموارد.

## أنماط ذات صلة

- [HATEOAS](../hateoas/): يضيف روابط وسائط تشعبية فوق الموارد فيكتشف العملاء الانتقالات بدلًا من تثبيتها في الكود.
- [ترقيم الصفحات](../ترقيم-الصفحات/): تحتاجه كل دالة List على مجموعة متنامية.
- [العملية طويلة الأمد](../العملية-طويلة-الأمد/): يمذج العمل البطيء مورد عملية يستطلعه العملاء.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): تحمل أسماء الموارد عادةً الإصدار الرئيسي في بادئة المسار.
- [الطلب الشرطي](../الطلب-الشرطي/): تجعل وسوم etag والشروط المسبقة التحديثات على الموارد المسمّاة آمنة تحت التزامن.
- [الاستجابة الجزئية](../الاستجابة-الجزئية/): يدع العملاء يطلبون بعض حقول مورد فقط.
- [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/): البديل المتمركز حول الإجراءات الذي يتجنبه هذا النمط عمدًا للواجهات البرمجية العامة.
- [التصميم بأولوية واجهة برمجة التطبيقات](../التصميم-بأولوية-واجهة-برمجة-التطبيقات/): العملية التي تحدث فيها نمذجة الموارد عادةً.

## المراجع وقراءات إضافية

- Roy Thomas Fielding، *Architectural Styles and the Design of Network-based Software Architectures*، أطروحة دكتوراه، University of California, Irvine، 2000. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- Leonard Richardson وSam Ruby، *RESTful Web Services*، O'Reilly Media، 2007. الكتاب الذي سمّى المعمارية الموجهة بالموارد.
- Google، «AIP-121: Resource-oriented design»، API Improvement Proposals. <https://google.aip.dev/121>
- Google، «AIP-122: Resource names»، API Improvement Proposals. <https://google.aip.dev/122>
- Google Cloud، «Resource-oriented design»، API Design Guide. <https://cloud.google.com/apis/design/resources>
- JJ Geewax، *API Design Patterns*، Manning، 2021. <https://www.manning.com/books/api-design-patterns>
- Arnaud Lauret، *The Design of Web APIs*، Manning، 2019. <https://www.manning.com/books/the-design-of-web-apis>
- Microsoft، «Web API design best practices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- توثيق Kubernetes، «Kubernetes API Concepts». <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- ويكيبيديا، «Resource-oriented architecture». <https://en.wikipedia.org/wiki/Resource-oriented_architecture>
