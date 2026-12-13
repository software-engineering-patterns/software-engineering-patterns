---
title: الاستجابة الجزئية
slug: الاستجابة-الجزئية
category: api-design
kind: pattern
summary: دع العميل يقول أي حقول المورد يحتاجها، وأعد تلك فقط.
aliases:
  - الاستجابة الجزئية
  - اختيار الحقول
  - مجموعات الحقول المتفرقة
  - قناع الحقول
  - قائمة الأمنيات
  - Partial Response
  - Field Selection
  - Sparse Fieldsets
  - Field Mask
  - Wish List
tags:
  - http
  - rest
  - performance
  - payload-size
related:
  - الجلب-الزائد
  - ترقيم-الصفحات
  - واجهات-خلفية-للواجهات-الأمامية
  - مرشح-المحتوى
  - الطلب-الشرطي
  - تركيب-واجهات-برمجة-التطبيقات
  - التصميم-الموجه-بالموارد
---
# الاستجابة الجزئية

## ملخص

تدع الاستجابة الجزئية العميل يسمّي الحقول التي يريدها، مثلًا `?fields=id,status,total`، فيعيد الخادم تمثيلًا لا يحتوي إلا تلك الحقول. إنها تقلص الحمولات، وتتجنب العمل المكلف لبيانات لا يقرؤها أحد، وتدع نقطة عامة الغرض واحدة تخدم عملاء مختلفين جدًا. والكلفة عقد أعقد، ومتغيرات ذاكرة مؤقتة أكثر، وطبقة تحليل وإسقاط على الخادم.

## أسماء أخرى

اختيار الحقول (Field Selection)، ومجموعات الحقول المتفرقة (Sparse Fieldsets في JSON:API)، وقناع الحقول أو قناع القراءة (Field Mask أو Read Mask في واجهات Google البرمجية)، و`$select` (في OData وMicrosoft Graph)، وقائمة الأمنيات (Wish List، لدى Zimmermann وزملائه، *Patterns for API Design*). ويقدم متغير قريب مجموعة صغيرة من **العروض** المسمّاة مثل `BASIC` و`FULL` بدلًا من قوائم حقول اعتباطية.

## الغرض

جعل كل عميل يستلم بالضبط المجموعة الجزئية من تمثيل المورد التي يحتاجها، حتى يقوم الخادم بعمل أقل، وتحمل الشبكة بايتات أقل، ولا تنمو للواجهة البرمجية نقطة منفصلة لكل شاشة.

## المشكلة

تعيد واجهة إدارة الطلبات البرمجية طلبًا كاملًا من `GET /v1/orders/{id}`: حقول الرأس، وملف العميل، وعنواني الشحن والفوترة، و40 بند سطر بتفاصيل المنتجات، وتفويضات الدفع، وتتبع الشحن المسحوب حيًا من ناقل، وتاريخ تدقيق. المستند الكامل نحو 60 كيلوبايت ويستغرق 180 ملّي ثانية لبنائه، معظمها في البحث لدى الناقل.

يستخدمه ثلاثة عملاء. لا يحتاج تطبيق الالتقاط في المستودع إلا وحدات SKU والكميات لبنود الأسطر. ويُظهر تطبيق الهاتف للعميل قائمة طلبات بالحالة والإجمالي. وتحتاج أداة المكتب الخلفي كل شيء. وتجري قائمة الهاتف 20 استدعاءً لكل شاشة وترمي أكثر من 95 بالمئة من كل استجابة. وينتظر المستخدمون على الشبكات البطيئة بيانات لا يرونها أبدًا، ويجري البحث لدى الناقل آلاف المرات في الساعة لأجل لا أحد.

هذا [الجلب الزائد](../الجلب-الزائد/) مصمم داخل الواجهة. يستطيع الفريق إضافة `/v1/orders/{id}/summary` و`/v1/orders/{id}/picking`، لكن كل شاشة جديدة ستحتاج حينها نقطة جديدة، وستنجرف النقاط متباعدة.

## السياق والقوى المؤثرة

- **يختلف العملاء.** تحتاج قائمة هاتف، وتصدير دفعي، ووحدة تحكم إدارية شرائح مختلفة جدًا من المورد نفسه.
- **البايتات والعمل كلاهما يكلّف.** يضر حجم الحمولة الشبكات البطيئة؛ ويضر حساب الحقول غير المستخدمة (الربط، والبحث البعيد) الخادم.
- **يضر تكاثر النقاط قابلية الصيانة.** نقطة لكل حالة استخدام تضاعف التوثيق، والاختبارات، والتناقضات.
- **تحب الذاكرات المؤقتة عددًا صغيرًا من المتغيرات.** كل قائمة حقول مميزة مفتاح ذاكرة مؤقتة مختلف.
- **يجب أن تبقى العقود مستقرة.** يحتاج العملاء الذين يعتمدون على حضور حقل قاعدة متوقعة لما يعنيه الحقل المحذوف أو المجهول.
- **يُطبّق التفويض لكل حقل.** قد تكون بعض الحقول (سعر التكلفة، والبيانات الشخصية) مرئية لبعض المستدعين فقط، بغض النظر عما يطلبونه.

## الحل

اقبل معامل اختيار حقول وأسقط التمثيل عليه قبل التسلسل.

1. **عرّف الصياغة.** قائمة مسارات حقول مفصولة بفواصل، بنقاط أو أقواس للتداخل، هي الخيار الشائع: `fields=id,status,total,customer.name`. وتقبل واجهات Google البرمجية [FieldMask](https://protobuf.dev/reference/protobuf/google.protobuf/) عبر معامل نظام أو ترويسة؛ وتستخدم JSON:API `fields[orders]=status,total`؛ ويستخدم OData `$select`.
2. **عرّف الافتراضي.** حين لا يرسل العميل اختيارًا، أعد المورد الكامل أو عرضًا افتراضيًا موثّقًا. وتغيير ذلك الافتراضي لاحقًا تغيير كاسر.
3. **تحقق من الاختيار.** ارفض المسارات المجهولة بـ`400 Bad Request` بدلًا من تجاهلها بصمت، حتى تظهر الأخطاء المطبعية أثناء التطوير. وتتجاهل بعض الواجهات البرمجية الحقول المجهولة من أجل [التوافق الأمامي](https://en.wikipedia.org/wiki/Forward_compatibility)؛ وفي الحالتين، وثّق ذلك.
4. **ضمّن الهوية دائمًا.** أعد معرّف المورد (وعادةً نوعه وإصداره) حتى حين لا يُطلب، حتى يستطيع العملاء الربط وتحديث الذاكرات المؤقتة.
5. **ادفع الاختيار إلى الأسفل.** استخدم الاختيار لتخطي العمل المكلف: لا تربط الجداول، ولا تستدعِ الخدمات البعيدة، ولا تفك تشفير الحقول التي لم تُطلب.
6. **طبّق التفويض بعد الاختيار.** الحقل المطلوب الذي لا يجوز للمستدعي رؤيته إما يُحذف أو يُرفض؛ ولا يُعاد أبدًا لمجرد أن أحدًا طلبه.

المشاركون هم **العميل**، الذي يذكر قائمة أمنياته؛ و**محلل الاختيار**، الذي يحوّل المعامل إلى شجرة مسارات؛ و**مجمّع المورد**، الذي لا يبني إلا الأجزاء التي تطلبها الشجرة؛ و**المُسقِط**، الذي يقص النتيجة على الشجرة قبل التسلسل.

يستبدل متغير **العرض** المسارات الاعتباطية بحفنة من الإسقاطات المسمّاة (`view=BASIC`، و`view=FULL`). العروض أسهل في التوثيق، والتخزين المؤقت، والتحسين، ويوصي AIP-157 لدى Google الآن بتعدادات العروض آلية أساسية، مع أقنعة الحقول بديلًا دقيقًا. اختر العروض حين تستطيع توقع حالات الاستخدام، وقوائم الحقول حين لا تستطيع.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Handler
    participant SP as Selection parser
    participant A as Resource assembler
    participant X as Carrier service
    C->>H: GET /orders/42?fields=id,status,lines.sku
    H->>SP: parse("id,status,lines.sku")
    SP-->>H: selection tree (validated)
    H->>A: build(order 42, tree)
    Note over A,X: tracking not requested, so no carrier call
    A-->>H: partial order
    H->>H: project onto tree, add id
    H-->>C: 200 {"id":42,"status":"packed","lines":[{"sku":"A-1"}]}
```

يحلل المعالج الاختيار ويتحقق منه أولًا، فيفشل المسار السيئ بسرعة ورخص. ويستشير المجمّع شجرة الاختيار قبل كل خطوة مكلفة. ثم يزيل المُسقِط أي شيء أنتجه المجمّع أثرًا جانبيًا، ضامنًا أن تطابق الاستجابة الاختيار بالضبط. ولأن قائمة الحقول في الرابط، تبني الذاكرات المؤقتة المشتركة مفاتيحها عليها تلقائيًا.

## مثال

تقبل خدمة الطلبات `fields` بمسارات منقّطة. وتُطبّق الاختيارات عبر المصفوفات، فيعني `lines.sku` «الـ`sku` لكل سطر».

```typescript
type Selection = Map<string, Selection>; // empty map = take the whole subtree

class InvalidSelectionError extends Error {}

const ORDER_SCHEMA = {
  id: true,
  status: true,
  placedAt: true,
  total: { amountCents: true, currency: true },
  customer: { id: true, name: true, email: true },
  lines: { sku: true, quantity: true, unitPriceCents: true, description: true },
  tracking: { carrier: true, trackingNumber: true, lastEvent: true },
} as const;

type Schema = { readonly [key: string]: true | Schema };

export function parseFields(raw: string | null, schema: Schema = ORDER_SCHEMA): Selection | undefined {
  if (raw === null || raw.trim() === "") return undefined; // no selection: default view
  const root: Selection = new Map();
  for (const path of raw.split(",").map((p) => p.trim()).filter(Boolean)) {
    let node = root;
    let shape: Schema | true = schema;
    for (const segment of path.split(".")) {
      if (shape === true || !(segment in shape)) {
        throw new InvalidSelectionError(`Unknown field "${path}"`);
      }
      shape = shape[segment];
      if (!node.has(segment)) node.set(segment, new Map());
      node = node.get(segment)!;
    }
  }
  return root;
}

export function project(value: unknown, selection: Selection | undefined): unknown {
  if (selection === undefined || selection.size === 0) return value;
  if (Array.isArray(value)) return value.map((item) => project(item, selection));
  if (value === null || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, child] of selection) {
    if (key in source) out[key] = project(source[key], child);
  }
  return out;
}

const wants = (selection: Selection | undefined, field: string): boolean =>
  selection === undefined || selection.has(field);
```

يستخدم المعالج `wants` لتخطي الأجزاء المكلفة و`project` لقص النتيجة. ويضيف دائمًا `id`.

```typescript
interface OrderRow { id: string; status: string; placedAt: string; totalCents: number; currency: string; customerId: string }

interface OrderStore {
  findOrder(id: string): Promise<OrderRow | undefined>;
  findLines(orderId: string): Promise<unknown[]>;
  findCustomer(customerId: string): Promise<unknown>;
}
interface CarrierClient { trackingFor(orderId: string): Promise<unknown> }

export async function getOrder(request: Request, store: OrderStore, carrier: CarrierClient): Promise<Response> {
  const url = new URL(request.url);
  const orderId = url.pathname.split("/").pop()!;

  let selection: Selection | undefined;
  try {
    selection = parseFields(url.searchParams.get("fields"));
  } catch (error) {
    if (!(error instanceof InvalidSelectionError)) throw error;
    return Response.json(
      { type: "https://api.example.com/problems/invalid-fields", title: "Invalid field selection", status: 400, detail: error.message },
      { status: 400, headers: { "content-type": "application/problem+json" } },
    );
  }

  const order = await store.findOrder(orderId);
  if (!order) return new Response(null, { status: 404 });

  // Only pay for what was asked for.
  const [lines, customer, tracking] = await Promise.all([
    wants(selection, "lines") ? store.findLines(order.id) : undefined,
    wants(selection, "customer") ? store.findCustomer(order.customerId) : undefined,
    wants(selection, "tracking") ? carrier.trackingFor(order.id) : undefined,
  ]);

  const full = {
    id: order.id,
    status: order.status,
    placedAt: order.placedAt,
    total: { amountCents: order.totalCents, currency: order.currency },
    customer,
    lines,
    tracking,
  };
  const body = { id: order.id, ...(project(full, selection) as object) };
  return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
}
```

تطلب قائمة الطلبات في الهاتف الآن ما تعرضه فقط:

```typescript
const response = await fetch("https://api.example.com/v1/orders/ord_8812?fields=status,total,placedAt");
const summary = (await response.json()) as {
  id: string;
  status: string;
  placedAt: string;
  total: { amountCents: number; currency: string };
};
```

الاستجابة بضع مئات من البايتات بدلًا من 60 كيلوبايت، ولا تُستدعى خدمة الناقل أبدًا. ولا ترسل أداة المكتب الخلفي `fields` وتحصل على الطلب كله كما من قبل، فلا يتأثر العملاء الحاليون.

## متى تستخدمه

- الموارد كبيرة أو تحتوي أجزاءً مكلفة الحساب، ولا يستخدم عملاء كثيرون إلا شريحة صغيرة.
- العملاء متنوعون (هاتف، وويب، وتكاملات شركاء) ولا تستطيع توقع كل شريحة مقدمًا.
- قيود عرض النطاق أو الأجهزة مهمة، كما على شبكات الهاتف أو في نشرات IoT (إنترنت الأشياء).
- تُغريك إضافة نقاط شبه مكررة مثل `/summary` و`/details` للمورد نفسه.
- تخدم واجهة برمجية عامة أطرافًا ثالثة لا تتحكم في احتياجاتها.

## متى لا تستخدمه

- الموارد صغيرة. إسقاط مستند بكيلوبايت واحد لا يوفر شيئًا ويضيف محللًا، واختبارات، وتجزئة للذاكرة المؤقتة.
- تتحكم في كل عميل وتستطيع تصميم استجابات مخصصة الغرض، مثلًا عبر طبقة [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/).
- معدل إصابة الذاكرة المؤقتة أهم من حجم الحمولة. تنتج قوائم الحقول الاعتباطية مفاتيح ذاكرة مؤقتة كثيرة؛ والعروض المسمّاة أو عدم الاختيار إطلاقًا تُخزّن مؤقتًا أفضل.
- المشكلة صفوف كثيرة جدًا لا حقول كثيرة جدًا. هذا يستدعي [ترقيم الصفحات](../ترقيم-الصفحات/) والترشيح.
- يحتاج العملاء بيانات من عدة موارد في استدعاء واحد. لن يساعد اختيار الحقول على مورد واحد؛ انظر إلى [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/) أو لغة استعلام مثل GraphQL.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| حمولات أصغر وعملاء أسرع على الشبكات البطيئة | عقد أعقد: الصياغة، والافتراضيات، وقواعد الحقول المجهولة |
| يتخطى الخادم العمل المكلف للحقول غير المطلوبة | كل اختيار مميز مدخل ذاكرة مؤقتة منفصل |
| تخدم نقطة واحدة حالات استخدام كثيرة | أصعب في اختبار كل تركيبة؛ وتختبئ العلل في الاختيارات النادرة |
| لا يحتاج العملاء الجدد نقاطًا جديدة | يجب أن يدفع الخادم الاختيار إلى الوصول للبيانات ليحصل على توفير حقيقي |
| يعلن العملاء اعتمادياتهم صراحة، ما يساعد التطور | يصبح التفويض والتوثيق على مستوى الحقل أكثر تعقيدًا |

التوتر المحوري المرونة مقابل القابلية للتوقع. يعطي اختيار الحقول الاعتباطي كل عميل ملاءمة تامة، لكن يجب أن يعالج الخادم تركيبات لم يختبرها أحد، وتمتلئ الذاكرات المؤقتة بالمتغيرات، ولا يظهر التوفير إلا إن وصل الاختيار إلى طبقة البيانات. وتتخلى العروض المسمّاة عن بعض الدقة مقابل تخزين مؤقت، وتوثيق، وتحسين أبسط بكثير. والحل الوسط العملي مجموعة صغيرة من العروض للحالات الشائعة، مع قائمة حقول للذيل الطويل.

## ملاحظات التنفيذ

- **الإسقاط وحده لا يوفر إلا البايتات.** إن بنيت الكائن الكامل ثم قصصته، لا تزال قاعدة البيانات والاستدعاءات البعيدة تجري. ادفع الاختيار إلى الاستعلامات واستدعاءات الخدمات حيث الكلفة.
- **احسب ETags على التمثيل المُسقَط.** يجب أن يتحقق [الطلب الشرطي](../الطلب-الشرطي/) من البايتات التي استلمها العميل فعلًا؛ ويحتاج اختياران للطلب نفسه وسمي كيان مختلفين.
- **وحّد الاختيار من أجل التخزين المؤقت.** رتّب المسارات وأزل تكرارها قبل بناء مفاتيح الذاكرة المؤقتة حتى يتشارك `status,id` و`id,status` مدخلًا.
- **حدّ الاختيار.** حدّد عمق التداخل وعدد المسارات حتى لا تصبح الاختيارات متجه حجب خدمة.
- **استخدم اختيار الحقول في الكتابات أيضًا.** تستخدم واجهات Google البرمجية قناع تحديث على `PATCH` حتى لا يغير العميل إلا الحقول التي يسمّيها؛ وهذا ابن عم هذا النمط على جانب الكتابة.
- **سجّل الاختيارات.** تخبرك معرفة الحقول التي يطلبها العملاء فعلًا بما هو آمن للإهمال وأي العروض تضيف.
- **لا تخلطه بترشيح الرسائل.** يزيل نمط [مرشح المحتوى](../مرشح-المحتوى/) من تكامل المؤسسات البيانات من الرسائل المتدفقة عبر خط معالجة؛ بينما تضع الاستجابة الجزئية الخيار في يد العميل وقت الطلب.

## استخدامات معروفة

- تدعم واجهات Google البرمجية الاستجابات الجزئية عبر أقنعة الحقول (مثلًا معامل النظام `fields`) وتعدادات العروض، كما يصف AIP-157.
- تعرّف JSON:API مجموعات الحقول المتفرقة بمعامل الاستعلام `fields[TYPE]`.
- يستخدم OData وMicrosoft Graph خيار الاستعلام `$select`.
- تعيد Stripe كائنات مدمجة افتراضيًا وتدع العملاء يسحبون الكائنات المرتبطة بمعامل `expand[]`، وهي مقاربة مكمّلة تنمّي الاستجابة عند الطلب بدلًا من تقليصها.
- تجعل GraphQL اختيار الحقول جوهر كل استعلام.

## أنماط ذات صلة

- [الجلب الزائد](../الجلب-الزائد/): النمط المضاد الذي تعالجه الاستجابات الجزئية.
- [ترقيم الصفحات](../ترقيم-الصفحات/): يحدّ عدد البنود؛ وتحدّ الاستجابة الجزئية الحقول لكل بند. ويجتمعان جيدًا.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): يفصّل الاستجابات على الخادم لكل نوع عميل بدلًا من ترك العميل يختار.
- [مرشح المحتوى](../مرشح-المحتوى/): يزيل البيانات غير المحتاجة من الرسائل داخل خط تكامل.
- [الطلب الشرطي](../الطلب-الشرطي/): يحتاج ETags محسوبة لكل إسقاط.
- [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/): يجمّع البيانات من عدة خدمات؛ ويستطيع اختيار الحقول إخبار المركّب بأي الخدمات يستدعي.
- [التصميم الموجه بالموارد](../التصميم-الموجه-بالموارد/): يعرّف الموارد التي تُختار حقولها.

## المراجع وقراءات إضافية

- Google، «AIP-157: Partial responses»، API Improvement Proposals. <https://google.aip.dev/157>
- Google، «AIP-161: Field masks»، API Improvement Proposals. <https://google.aip.dev/161>
- JSON:API، «JSON:API Specification»، القسم الخاص بمجموعات الحقول المتفرقة. <https://jsonapi.org/format/>
- Microsoft، «Use query parameters to customize responses»، توثيق Microsoft Graph. <https://learn.microsoft.com/en-us/graph/query-parameters>
- Olaf Zimmermann وMirko Stocker وDaniel Lübke وUwe Zdun وCesare Pautasso، *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*، Addison-Wesley، 2022. يصف نمطي Wish List وWish Template. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- JJ Geewax، *API Design Patterns*، Manning، 2021. يغطي الاسترجاعات والتحديثات الجزئية بأقنعة الحقول. <https://www.manning.com/books/api-design-patterns>
- Stripe، «Expanding responses»، مرجع Stripe API. <https://docs.stripe.com/api/expanding_objects>
- Microsoft، «Extraneous Fetching antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Zalando، «RESTful API and Event Guidelines». <https://opensource.zalando.com/restful-api-guidelines/>
