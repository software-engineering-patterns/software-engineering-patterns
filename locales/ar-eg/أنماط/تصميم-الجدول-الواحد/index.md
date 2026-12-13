---
title: تصميم الجدول الواحد
slug: تصميم-الجدول-الواحد
category: data
kind: pattern
summary: خزّن عدة أنواع كيانات في جدول NoSQL واحد، بمفاتيح عامة محمّلة بأكثر من معنى مشكّلة حتى يكون كل نمط وصول استعلامًا واحدًا.
aliases:
  - تصميم الجدول الواحد
  - نمذجة الجدول الواحد
  - الجدول المحمّل
  - Single-Table Design
  - Single-Table Modeling
  - Overloaded Table
tags:
  - nosql
  - dynamodb
  - key-value-store
  - schema-design
related:
  - إلغاء-التطبيع
  - وراثة-الجدول-الواحد
  - قائمة-التجاور
  - جدول-الفهرس
  - أقسام-نطاقات-المفاتيح
  - العرض-المجسّد
  - الاستمرارية-متعددة-اللغات
  - قاعدة-بيانات-لكل-خدمة
---
# تصميم الجدول الواحد

## ملخص

يضع تصميم الجدول الواحد كل أنواع الكيانات في خدمة (العملاء، والطلبات، وبنود الطلبات) في جدول واحد عريض الأعمدة أو من نوع مفتاح وقيمة، ويعطي الصفوف سمات مفاتيح عامة مثل `PK` و`SK` تشفّر قيمها نوع الكيان وعلاقاته. وتتشارك العناصر التي تُقرأ معًا مفتاح قسم، فيُرجع استعلام واحد عميلًا وأحدث طلباته، «مربوطة» أصلًا. وتصمم المفاتيح من أنماط الوصول، لا من الكيانات، وهذا عكس النمذجة العلائقية.

## أسماء أخرى

نمذجة الجدول الواحد (Single-table modeling)، والجدول المحمّل (overloaded table)، والمفاتيح المحمّلة (overloaded keys). ولا تخلط بينه وبين [وراثة الجدول الواحد](../وراثة-الجدول-الواحد/)، نمط التعيين الكائني العلائقي الذي يخزّن تدرج أصناف في جدول علائقي واحد. الاسمان متشابهان؛ والمشكلتان لا علاقة بينهما.

## الغرض

خدمة كل مسار قراءة معروف لخدمة بطلب واحد إلى مخزن مقسّم أفقيًا بلا ربطات، بوضع العناصر ذات الصلة معًا تحت مفاتيح أقسام مشتركة وتشفير ترتيب الفرز في مفاتيح فرز مركبة.

## المشكلة

تنقل خدمة الطلبات لمتجر إلكتروني من PostgreSQL إلى Amazon DynamoDB، قاعدة بيانات [NoSQL](https://en.wikipedia.org/wiki/NoSQL) تتوسع بتجزئة مفتاح قسم كل عنصر على عقد التخزين. كان للمخطط العلائقي ثلاثة جداول (customers، وorders، وorder_items) وكانت صفحة العميل تشغّل استعلامًا واحدًا بربطين.

يعكس النقل الأول ذلك المخطط: ثلاثة جداول DynamoDB. والآن تحتاج صفحة العميل `GetItem` على Customers، و`Query` على Orders حسب العميل، ثم `BatchGetItem` على OrderItems لكل طلب معروض. تلك ثلاث رحلات ذهاب وإياب متتالية، تُفوتر كلٌّ منها منفصلة، ولكلٍّ منها ذيل كمونها. ويتضاعف كمون الصفحة عند المئين 99. والأسوأ، لا توجد طريقة بلا معاملات لإبقاء الجداول الثلاثة متسقة، ويصبح «الطلب بلا بنوده» حالة يستطيع المستخدم رؤيتها فعلًا.

لا يملك DynamoDB مشغّل ربط بالتصميم: لا تتوسع الربطات بشكل متوقع عبر الأقسام، والكمون المتوقع بأي حجم هو وعد المنتج كله. إن أردت رحلة ذهاب وإياب واحدة، فيجب تخزين البيانات بالطريقة التي تُقرأ بها.

## السياق والقوى المؤثرة

- **لا ربطات، بالتصميم.** يقدّم المخزن عمليات بحث بالمفاتيح، واستعلامات نطاقات داخل قسم واحد، وفهارس ثانوية. وأي شيء آخر مسح.
- **تكلّف رحلات الذهاب والإياب كمونًا ومالًا.** لكل طلب عبء شبكة ويُفوتر لكل وحدة سعة قراءة أو كتابة.
- **أنماط الوصول معروفة في الغالب.** لخدمة معاملاتية عادةً قائمة قصيرة مستقرة من الاستعلامات: اجلب العميل، واسرد طلبات عميل من الأحدث، واجلب طلبًا ببنوده، وجد الطلبات حسب الحالة.
- **للأقسام حدود إنتاجية.** يجب أن تنشر المفاتيح الحمل؛ والمفتاح الذي يكتب إليه الجميع يصبح قسمًا ساخنًا.
- **مجموعات العناصر وحدة المحلية.** تُخزّن العناصر التي تتشارك مفتاح قسم معًا، مرتبة حسب مفتاح الفرز، ويمكن قراءتها في `Query` واحد.
- **المرونة مكلفة لاحقًا.** قد يتطلب نمط وصول جديد لا تدعمه المفاتيح ملئًا رجعيًا أو فهرسًا جديدًا.

## الحل

ابدأ بسرد كل نمط وصول، بمدخلاته وحجم نتيجته المتوقع. ثم صمم جدولًا واحدًا تجيب مفاتيحه عنها كلها.

- **أسماء مفاتيح عامة.** تُسمى مفاتيح الجدول `PK` و`SK` (و`GSI1PK` و`GSI1SK` لأول فهرس ثانوي عام)، لأن كل نوع كيان يضع فيها أشياء مختلفة.
- **قيم مفاتيح ببادئات.** تحمل القيم نوع الكيان: `CUSTOMER#c-42` و`ORDER#o-981`. وهذا يمنع الأنواع المختلفة من التصادم ويجعل العناصر ذاتية الوصف.
- **مجموعات العناصر لعلاقات واحد إلى متعدد.** يتشارك عميل وطلباته `PK = CUSTOMER#c-42`. ويُرجع `Query` على ذلك المفتاح كليهما في طلب واحد.
- **مفاتيح الفرز للترتيب والترشيح.** تستخدم الطلبات `SK = #ORDER#2026-12-01T10:15:00Z#o-981`، فتُرتب المجموعة حسب الزمن ويختار شرط `begins_with` أو نطاق نافذة.
- **فهارس ثانوية معكوسة أو محمّلة.** يعيد فهرس ثانوي عام (GSI) تقسيم العناصر نفسها حسب سمات مختلفة، معطيًا مسار وصول ثانيًا، مثلًا «الطلب ببنوده حسب معرّف الطلب».
- **سمات مكررة.** حيث تحتاج قراءة قيمة من كيان ذي صلة، انسخها، كما في أي [إلغاء التطبيع](../إلغاء-التطبيع/) مقصود.
- **المعاملات عند الأطراف.** تستخدم الكتابات متعددة العناصر التي يجب أن تنجح معًا، مثل طلب وبنوده، واجهة الكتابة المعاملاتية للمخزن.

المشاركون **الجدول** بمفاتيحه العامة، و**معيّنات الكيانات** التي تترجم كائنات النطاق إلى عناصر وبالعكس، و**دوال أنماط الوصول** (واحدة لكل استعلام معروف)، و**الفهارس الثانوية** التي تخدم الأنماط التي لا يستطيع المفتاح الأساسي خدمتها.

## البنية

```mermaid
flowchart LR
    subgraph P1["Partition CUSTOMER#c-42"]
        C["SK CUSTOMER#c-42<br/>Customer profile"]
        O1["SK #ORDER#2026-12-01...#o-981<br/>Order"]
        O2["SK #ORDER#2026-11-14...#o-950<br/>Order"]
    end
    subgraph P2["Partition ORDER#o-981"]
        I1["SK ITEM#SKU-1<br/>Order line"]
        I2["SK ITEM#SKU-7<br/>Order line"]
    end
    O1 -. "GSI1PK ORDER#o-981" .-> P2
```

يحمل قسم العميل الملف الشخصي وطلباته. ولأن `#` يترتب قبل الأحرف، يُرجع استعلام تنازلي الملف الشخصي أولًا ثم الطلبات من الأحدث إلى الأقدم، فتكون «صفحة العميل» `Query` واحدًا بحد. وتعيش بنود الطلب في قسمها الخاص المفهرس بمعرّف الطلب. ويحمل عنصر الطلب أيضًا `GSI1PK = ORDER#o-981`، وكذلك بنوده، فيُرجع استعلام واحد على GSI طلبًا مع كل بنوده.

## مثال

يستخدم هذا المستودع عميل المستندات في AWS SDK for JavaScript v3. كل نمط وصول دالة، وكل دالة طلب واحد.

```typescript
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

export interface Customer { customerId: string; name: string; email: string }
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order {
  orderId: string;
  customerId: string;
  createdAt: string; // ISO 8601, sorts chronologically as a string
  status: "placed" | "shipped" | "delivered";
  totalCents: number;
}

const TABLE = process.env.ORDERS_TABLE ?? "orders";

const keys = {
  customer: (id: string) => ({ PK: `CUSTOMER#${id}`, SK: `CUSTOMER#${id}` }),
  email: (email: string) => ({ PK: `EMAIL#${email.toLowerCase()}`, SK: "EMAIL" }),
  order: (o: Pick<Order, "customerId" | "createdAt" | "orderId">) => ({
    PK: `CUSTOMER#${o.customerId}`,
    SK: `#ORDER#${o.createdAt}#${o.orderId}`,
    GSI1PK: `ORDER#${o.orderId}`,
    GSI1SK: `ORDER#${o.orderId}`,
  }),
  line: (orderId: string, sku: string) => ({
    PK: `ORDER#${orderId}`,
    SK: `ITEM#${sku}`,
    GSI1PK: `ORDER#${orderId}`,
    GSI1SK: `ITEM#${sku}`,
  }),
};

export class OrderStore {
  private readonly db: DynamoDBDocumentClient;

  constructor(client = new DynamoDBClient({})) {
    this.db = DynamoDBDocumentClient.from(client);
  }

  // Access pattern 1: register a customer with a unique email.
  async createCustomer(c: Customer): Promise<void> {
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: TABLE, Item: { ...keys.customer(c.customerId), Type: "Customer", ...c },
                 ConditionExpression: "attribute_not_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.email(c.email), Type: "EmailClaim", customerId: c.customerId },
                 ConditionExpression: "attribute_not_exists(PK)" } },
      ],
    }));
  }

  // Access pattern 2: place an order and its lines atomically.
  async placeOrder(order: Order, lines: OrderLine[]): Promise<void> {
    if (lines.length > 98) throw new Error("Order too large for a single transaction");
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { ConditionCheck: { TableName: TABLE, Key: keys.customer(order.customerId),
                            ConditionExpression: "attribute_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.order(order), Type: "Order", ...order } } },
        ...lines.map((l) => ({
          Put: { TableName: TABLE, Item: { ...keys.line(order.orderId, l.sku), Type: "OrderLine", ...l } },
        })),
      ],
    }));
  }

  // Access pattern 3: customer page, profile plus the latest orders, one request.
  async customerWithRecentOrders(customerId: string, limit = 10): Promise<{ customer?: Customer; orders: Order[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk",
      ExpressionAttributeValues: { ":pk": `CUSTOMER#${customerId}` },
      ScanIndexForward: false, // CUSTOMER# sorts after #ORDER#, so the profile comes first
      Limit: limit + 1,
    }));
    const customer = Items.find((i) => i.Type === "Customer") as Customer | undefined;
    const orders = Items.filter((i) => i.Type === "Order") as Order[];
    return { customer, orders };
  }

  // Access pattern 4: an order with all its lines, via the inverted index.
  async orderWithLines(orderId: string): Promise<{ order?: Order; lines: OrderLine[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": `ORDER#${orderId}` },
    }));
    return {
      order: Items.find((i) => i.Type === "Order") as Order | undefined,
      lines: Items.filter((i) => i.Type === "OrderLine") as OrderLine[],
    };
  }
}
```

وعند الاستخدام، من معالج دفع وصفحة عميل:

```typescript
const store = new OrderStore();

await store.createCustomer({ customerId: "c-42", name: "Ada Park", email: "ada@example.com" });

await store.placeOrder(
  { orderId: "o-981", customerId: "c-42", createdAt: new Date().toISOString(), status: "placed", totalCents: 5_998 },
  [{ sku: "SKU-1", quantity: 2, unitPriceCents: 2_999 }],
);

const page = await store.customerWithRecentOrders("c-42");
console.log(page.customer?.name, page.orders.map((o) => o.orderId));

const detail = await store.orderWithLines("o-981");
console.log(detail.order?.status, detail.lines.length);
```

لاحظ أن سمة `Type`، لا تخطيط المفاتيح، هي التي تخبر المعيّن ما كل عنصر، فلا يحتاج القارئ تحليل المفاتيح أبدًا. وعنصر مطالبة البريد الإلكتروني حيلة شائعة لفرض التفرد على سمة غير مفتاحية. ويوجد حارس الحجم لأن معاملات DynamoDB محدودة في عدد العناصر التي قد تمسها (100 وقت الكتابة)؛ وستحتاج الطلبات الأكبر استراتيجية كتابة مختلفة.

## متى تستخدمه

- حين اخترت مخزن مفاتيح وقيم أو مخزنًا عريض الأعمدة مقسّمًا (DynamoDB، ومخازن بأسلوب Cassandra، وAzure Cosmos DB بحاوية مشتركة) لكمونه المتوقع على نطاق واسع.
- حين تكون أنماط وصول الخدمة معروفة، وقليلة، ومستقرة، كما في معظم الخدمات المصغرة المعاملاتية.
- حين تحتاج الصفحات أو استدعاءات الواجهة البرمجية عدة أنواع كيانات ذات صلة دفعة واحدة والكمون مهم.
- حين تريد معاملات متعددة الكيانات، وهي متاحة فقط داخل جدول واحد في بعض المخازن.
- حين تهم البساطة التشغيلية: جدول واحد يعني مجموعة واحدة من إعدادات السعة، والنسخ الاحتياطية، والإنذارات، والتدفقات.

## متى لا تستخدمه

- حين لا تزال أنماط الوصول قيد الاكتشاف، كما في منتج مبكر أو عبء عمل تحليلي. فقاعدة بيانات علائقية أو مخزن باستعلامات مخصصة سيوفر عليك ملئًا رجعيًا مؤلمًا.
- حين يحتاج المحللون استكشاف البيانات. فالمفاتيح المحمّلة وأنواع العناصر المختلطة معادية لأدوات SQL على الصادرات؛ غذِّ مستودعًا عبر [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) بدلًا من ذلك.
- حين يكون لأنواع الكيانات المختلفة احتياجات إنتاجية، أو احتفاظ، أو نسخ احتياطي مختلفة بشدة. فالجداول المنفصلة تتيح لك ضبط كلٍّ منها.
- حين يكون فريقك جديدًا على المخزن. فالجداول البسيطة المتعددة مع بضع رحلات ذهاب وإياب إضافية أسهل تعلمًا، وتجدها فرق كثيرة كافية، خاصة مع محللات GraphQL التي تجلب لكل نوع على أي حال.
- حين تحتاج فعلًا ربطات وتجميعات عبر أبعاد اعتباطية. استخدم الأداة الصحيحة، وفق [الاستمرارية متعددة اللغات](../الاستمرارية-متعددة-اللغات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل نمط وصول طلب واحد، بكمون متوقع | المخطط معتم: تشفّر قيم المفاتيح معنى يعيش في الكود |
| لا ربطات في جانب التطبيق؛ رحلات ذهاب وإياب أقل وكلفة أدنى | قد تحتاج أنماط الوصول الجديدة فهارس جديدة أو ملئًا رجعيًا كاملًا |
| يمكن كتابة العناصر ذات الصلة في معاملة واحدة | يتطلب تحليل أنماط وصول مسبقًا منضبطًا |
| جدول واحد للتوفير، والمراقبة، والنسخ الاحتياطي، والبث | تعقّد أنواع العناصر المختلطة الصادرات، والتحليلات، والتصحيح المخصص |
| يتوسع أفقيًا بلا مفاجآت من مخطط الاستعلامات | تنشئ اختيارات المفاتيح السيئة أقسامًا ساخنة لا يصلحها أي إعداد سعة |

التوتر المحوري بين أداء مضبوط على استعلامات اليوم ومرونة لاستعلامات الغد. ينمذج المخطط العلائقي النطاق ويتيح لمخطط الاستعلامات التكيف مع أسئلة جديدة؛ وينمذج تصميم الجدول الواحد الأسئلة ويجعل الأجوبة رخيصة، لكن كل سؤال جديد تغيير تصميم. ويؤتي النهج ثماره حين تكون قائمة الأسئلة قصيرة ومستقرة، ويصبح ضريبة حين لا تكون. وAlex DeBrie، الذي فعل الكثير لنشر النهج، صريح في أن الجداول المتعددة تظل خيارًا معقولًا لفرق كثيرة.

## ملاحظات التنفيذ

- **اكتب جدول أنماط الوصول أولًا.** لكل نمط اسرد الكيان، والمدخلات، وشرط المفتاح، والفهرس، وأي مرشح. وراجعه قبل كتابة الكود.
- **أبقِ المفاتيح عامة والبيانات صريحة.** خزّن `customerId` و`createdAt` و`Type` سماتٍ عادية أيضًا، حتى تستطيع إعادة بناء المفاتيح أثناء ترحيل.
- **استخدم قيمًا قابلة للفرز في مفاتيح الفرز.** تترتب الطوابع الزمنية بصيغة ISO 8601 و[معرّفات ULID](https://github.com/ulid/spec) معجميًا بترتيب الزمن؛ ولا تفعل الأعداد الصحيحة العادية ما لم تُحشَ.
- **احذر الأقسام الساخنة.** يركّز مفتاح قسم مثل `STATUS#placed` كل طلب جديد على مفتاح واحد. جزّئه (`STATUS#placed#3`) أو اختر تصميم فهرس مختلفًا؛ انظر [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/) للمفاضلات الكامنة.
- **الفهارس المتناثرة ميزة.** لا تظهر في الفهرس إلا العناصر التي لها سمات مفتاح GSI، فضبط `GSI2PK` على الطلبات المفتوحة فقط يعطي فهرس «طلبات مفتوحة» رخيصًا.
- **خطط للترحيلات ملئًا رجعيًا.** تعني إضافة نمط عادةً كتابة سكربت يمسح الجدول ويضيف سمات مفاتيح جديدة، ثم تحويل القراءات، بأسلوب [التوسيع والتقليص](../التوسيع-والتقليص/).
- **اختبر مقابل المحرك الحقيقي.** يلتقط DynamoDB Local أو محاكي حاوية أخطاء شروط المفاتيح والحدود التي تخفيها البدائل الوهمية.
- **تناسب قوائم التجاور بشكل طبيعي.** تُنمذج علاقات متعدد إلى متعدد عناصرَ حواف في الاتجاهين، قريب NoSQL لـ[قائمة التجاور](../قائمة-التجاور/) العلائقية.

## استخدامات معروفة

- يوثّق دليل مطوري DynamoDB من Amazon الفهارس الثانوية العامة المحمّلة وتصاميم قوائم التجاور المبنية على هذا النهج.
- كتاب *The DynamoDB Book* لـAlex DeBrie مبني حول تصميم الجدول الواحد ويمر على عدة نماذج بيانات كاملة.
- قدّمت محاضرات Rick Houlihan في AWS re:Invent عن أنماط تصميم DynamoDB المتقدمة نمذجة الجدول الواحد لجمهور واسع.
- توجد مكتبات مثل ElectroDB وDynamoDB Toolbox إلى حد كبير لإدارة تعيين الكيانات والمفاتيح المركبة لتصاميم الجدول الواحد.

## أنماط ذات صلة

- [إلغاء التطبيع](../إلغاء-التطبيع/): الحركة العامة لتخزين البيانات بالطريقة التي تُقرأ بها؛ ويطبقها تصميم الجدول الواحد على تخطيط المفاتيح.
- [وراثة الجدول الواحد](../وراثة-الجدول-الواحد/): نمط ORM مشابه الاسم لكن لا علاقة له لتدرجات الأصناف في الجداول العلائقية.
- [جدول الفهرس](../جدول-الفهرس/): الفهرس الثانوي المبني يدويًا الذي تؤتمته فهارس GSI.
- [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/): كيف تقسم المخازن البيانات حسب المفتاح، ما يحكم خطر الأقسام الساخنة.
- [العرض المجسّد](../العرض-المجسّد/): طريقة بديلة لحساب بيانات مشكّلة للقراءة مسبقًا، كثيرًا ما تغذيها تدفقات من الجدول.
- [قائمة التجاور](../قائمة-التجاور/): السلف العلائقي لنمذجة قوائم التجاور للرسوم البيانية في DynamoDB.
- [الاستمرارية متعددة اللغات](../الاستمرارية-متعددة-اللغات/): تقرن مخزنًا تشغيليًا بجدول واحد بمستودع أو محرك بحث للاستعلامات المرنة.
- [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/): جدول واحد لكل خدمة طريقة شائعة لرسم ذلك الحد.

## المراجع وقراءات إضافية

- Alex DeBrie، *The DynamoDB Book*، نشر ذاتي، 2020. <https://www.dynamodbbook.com/>
- Alex DeBrie، «The What, Why, and When of Single-Table Design with DynamoDB». <https://www.alexdebrie.com/posts/dynamodb-single-table/>
- Amazon Web Services، «Best practices for designing and architecting with DynamoDB»، Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html>
- Amazon Web Services، «Best practices for managing many-to-many relationships in DynamoDB tables» (نمط تصميم قائمة التجاور)، Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-adjacency-graphs.html>
- Rick Houlihan، «Amazon DynamoDB Deep Dive: Advanced Design Patterns for DynamoDB» (DAT401)، AWS re:Invent 2018.
- Mostafa Elhemali وآخرون، «Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service»، USENIX Annual Technical Conference، 2022. <https://www.usenix.org/conference/atc22/presentation/elhemali>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصلان 2 و6 عن نماذج البيانات والتقسيم.
- ويكيبيديا، «Amazon DynamoDB». <https://en.wikipedia.org/wiki/Amazon_DynamoDB>
