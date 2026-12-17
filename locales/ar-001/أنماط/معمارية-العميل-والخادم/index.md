---
title: معمارية العميل والخادم
slug: معمارية-العميل-والخادم
category: architecture
kind: pattern
summary: قسّم النظام إلى خوادم تملك الموارد وتقدّم الخدمات، وعملاء يطلبون تلك الخدمات عبر شبكة.
aliases:
  - معمارية العميل والخادم
  - نموذج العميل والخادم
  - Client-Server Architecture
  - Client-server model
  - Client/server
tags:
  - architecture-style
  - distributed-systems
  - networking
related:
  - معمارية-النظير-للنظير
  - المعمارية-الطبقية
  - السمسار
  - استدعاء-الإجراء-البعيد
  - الطلب-والرد
  - بوابة-واجهة-برمجة-التطبيقات
  - واجهات-خلفية-للواجهات-الأمامية
  - المهلة
---
# معمارية العميل والخادم

## ملخص

في معمارية العميل والخادم، يملك الخادم موردًا (بيانات، أو حوسبة، أو جهازًا) ويكشفه خدمةً، ويرسل العملاء طلبات إلى الخادم ويستقبلون الاستجابات. يبدأ العملاء كل تفاعل؛ وتنتظر الخوادم، وتجيب، ولا تستدعي العملاء أبدًا دون طلب. إنها الشكل الافتراضي للويب، وقواعد البيانات، والبريد الإلكتروني، وأغلب أنظمة الأعمال، وقوتها أن مكانًا واحدًا موثوقًا يحمل الحالة المشتركة.

## أسماء أخرى

نموذج العميل والخادم، والعميل/الخادم، ومعمارية الطلب والاستجابة.

## الغرض

مركزة الموارد المشتركة والقواعد التي تحميها في مكان واحد (الخادم)، وإتاحة استخدامها لمستهلكين مستقلين كثيرين (العملاء) عبر شبكة، والسماح للجانبين بالتطور والتوسع والنشر منفصلين ما دام البروتوكول بينهما صامدًا.

## المشكلة

تدير سلسلة إقليمية اثني عشر متجرًا لأدوات البناء. لكل متجر تطبيق نقاط بيع خاص به بقاعدة بيانات مخزون محلية. وكل ليلة ترسل المتاجر جداول المخزون بالبريد إلى المقر الرئيسي، حيث يدمجها أحدهم يدويًا.

أثناء النهار، يتصل مقاول بالمتجر 3 طالبًا أربعين كيس إسمنت. لدى المتجر 3 عشرة. فيهاتف الموظف المتجر 7، الذي «ينبغي أن يكون لديه الكثير»، ويرسل المقاول عبر المدينة. وكان المتجر 7 قد باع آخر ثلاثين كيسًا قبل ساعة. وفي الأثناء، يواصل المتجر الإلكتروني، الذي يقرأ جدول الليلة الماضية المدمج، بيع إسمنت لا يملكه أي متجر. وتستغرق تغييرات الأسعار أسبوعًا لتصل إلى كل صندوق دفع لأن أحدهم يجب أن يحدّث كل قاعدة بيانات. وحين يتعطل قرص صندوق دفع، يفقد ذلك المتجر يومًا من سجلات المبيعات.

تحتاج المتاجر إلى عرض واحد مشترك حالي للمخزون والأسعار، تحميه قواعد يطيعها كل صندوق دفع، دون أن يحتاج كل صندوق دفع إلى معرفة كل صندوق آخر.

## السياق والقوى المؤثرة

- **الحالة المشتركة تحتاج إلى مالك واحد.** يجب أن تكون مستويات المخزون، وأرصدة الحسابات، والحجوزات متسقة؛ والنسخ الكثيرة تنجرف.
- **المستهلكون كثيرون ومتنوعون.** صناديق الدفع، وموقع ويب، وتطبيق جوال، وأداة تقارير كلها تحتاج إلى البيانات نفسها بأشكال مختلفة.
- **العملاء أقل جدارة بالثقة وأقل موثوقية.** يعملون على أجهزة لا تتحكم فيها، وينقطعون عن الشبكة، وقد يُعبث بهم. وقواعد الأعمال المفروضة على العميل فقط مجرد اقتراحات.
- **الشبكة ليست مجانية.** كل طلب يضيف زمن استجابة وقد يفشل، أو تنتهي مهلته، أو يصل مرتين.
- **الأشياء المركزية تصبح عنق زجاجة.** الخادم الواحد حد سعة ونقطة إخفاق وحيدة.
- **التطور المستقل.** تريد ترقية الخادم دون إجبار كل عميل على التحديث في اليوم نفسه، والعكس.

## الحل

قسّم النظام إلى دورين يربطهما بروتوكول شبكي، كما هو موصوف في [نموذج العميل والخادم](https://en.wikipedia.org/wiki/Client%E2%80%93server_model):

- **الخادم**: عملية طويلة التشغيل تملك موردًا، وتستمع عند عنوان معروف، وتفرض قواعد استخدام المورد، وتجيب عن الطلبات. وتخدم عملاء كثيرين بالتزامن.
- **العميل**: عملية تعرف عنوان الخادم، وترسل طلبات حين تحتاج إلى شيء، وتعرض الاستجابات أو تستخدمها. ولا يتحدث العملاء بعضهم إلى بعض.
- **البروتوكول**: العقد بينهما: صيغ الرسائل، والعمليات، ورموز الأخطاء، وقواعد الإصدارات. وHTTP، وبروتوكولات نقل SQL، وSMTP (بروتوكول نقل البريد البسيط)، وgRPC كلها بروتوكولات عميل وخادم.

اللاتماثل هو المقصود. الخادم هو السلطة؛ والعميل مستهلك. يأتي العملاء ويذهبون، ولا يحتاج الخادم إلى معرفة وجودهم حتى يتصلوا.

خياران يشكّلان كل تصميم عميل وخادم:

- **عميل رقيق أم سميك.** لا يفعل [العميل الرقيق](https://en.wikipedia.org/wiki/Thin_client) أكثر من عرض ما يرسله الخادم؛ ويشغّل [العميل السميك](https://en.wikipedia.org/wiki/Fat_client) منطقًا كبيرًا محليًا. تبدو العملاء السميكة أسرع وتعمل دون اتصال، لكنها تكرر المنطق وأصعب تحديثًا.
- **تفاعل خادم عديم الحالة أم ذو حالة.** يضع [البروتوكول عديم الحالة](https://en.wikipedia.org/wiki/Stateless_protocol) كل ما يلزم لمعالجة الطلب في الطلب نفسه، فتستطيع أي نسخة خادم الإجابة عنه. ويبني أسلوب REST (نقل الحالة التمثيلية) لروي فيلدينغ على العميل والخادم مع انعدام الحالة تحديدًا حتى تتوسع الخوادم أفقيًا خلف موازن حمل.

العميل والخادم قرار توزيع، ويجتمع مع قرارات بنيوية. فالخادم عادةً [المعمارية الطبقية](../المعمارية-الطبقية/) داخليًا، والنظام الكلاسيكي ثلاثي المستويات يضع العرض على العميل، ومنطق الأعمال على خادم تطبيقات، والبيانات على خادم قاعدة بيانات.

## البنية

```mermaid
flowchart LR
    R1[Register, Store 3] -->|HTTPS request| LB
    R2[Register, Store 7] -->|HTTPS request| LB
    W[Online shop] -->|HTTPS request| LB
    LB[Load balancer] --> S1[Inventory server A]
    LB --> S2[Inventory server B]
    S1 --> DB[(Inventory database)]
    S2 --> DB
```

يبدأ كل سهم من عميل. ترسل صناديق الدفع والمتجر الإلكتروني الطلبات إلى عنوان واحد معروف. ويوزعها موازن حمل على نسخ خادم متطابقة عديمة الحالة، تتشارك قاعدة بيانات واحدة مصدرًا للحقيقة. وتعود الاستجابات عبر الاتصال نفسه. ولا يتحدث صندوق دفع أبدًا إلى صندوق آخر؛ فحين يريد المتجر 3 معرفة ما لدى المتجر 7، يسأل الخادم.

## مثال

يكشف خادم المخزون عمليتين: الاستعلام عن المخزون وحجز المخزون. والحجز القاعدة التي يجب أن تعيش على الخادم، لأن صندوقي دفع قد يحاولان بيع آخر كيس إسمنت في اللحظة نفسها. ويستخدم الخادم وحدة `http` المدمجة في Node.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface StockLevel { sku: string; storeId: string; onHand: number }
interface ReserveRequest { sku: string; storeId: string; quantity: number; requestId: string }

// Stand-in for the database; a real server would use a transaction or a conditional UPDATE.
const stock = new Map<string, number>([["CEMENT-40LB@store-3", 10], ["CEMENT-40LB@store-7", 0]]);
const completedRequests = new Map<string, StockLevel>(); // makes reserve idempotent

function key(sku: string, storeId: string): string {
  return `${sku}@${storeId}`;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/stock") {
      const sku = url.searchParams.get("sku") ?? "";
      const levels: StockLevel[] = [...stock.entries()]
        .filter(([k]) => k.startsWith(`${sku}@`))
        .map(([k, onHand]) => ({ sku, storeId: k.split("@")[1]!, onHand }));
      return send(res, 200, levels);
    }

    if (req.method === "POST" && url.pathname === "/reservations") {
      const body = (await readJson(req)) as ReserveRequest;
      const previous = completedRequests.get(body.requestId);
      if (previous) return send(res, 200, previous); // retry of a request we already handled

      const k = key(body.sku, body.storeId);
      const onHand = stock.get(k) ?? 0;
      if (!Number.isInteger(body.quantity) || body.quantity <= 0) {
        return send(res, 400, { error: "quantity must be a positive integer" });
      }
      if (onHand < body.quantity) {
        return send(res, 409, { error: "insufficient stock", onHand });
      }
      stock.set(k, onHand - body.quantity);
      const result: StockLevel = { sku: body.sku, storeId: body.storeId, onHand: onHand - body.quantity };
      completedRequests.set(body.requestId, result);
      return send(res, 201, result);
    }

    send(res, 404, { error: "not found" });
  } catch {
    send(res, 500, { error: "internal error" });
  }
});

server.listen(8080);
```

العميل غلاف صغير ذو أنواع تتشاركه كل صناديق الدفع والمتجر الإلكتروني. يخفي البروتوكول، ويطبّق مهلة، ويحوّل رموز حالة HTTP إلى نتائج ذات معنى.

```typescript
import type { ReserveRequest, StockLevel } from "./inventory-protocol"; // types shared with the server

export class InsufficientStockError extends Error {
  constructor(public readonly onHand: number) {
    super(`Only ${onHand} in stock`);
    this.name = "InsufficientStockError";
  }
}

export class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 3_000) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const response = await fetch(`${this.baseUrl}/stock?sku=${encodeURIComponent(sku)}`, {
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`Stock query failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel[];
  }

  // Pass the same requestId when retrying, so the server can deduplicate.
  async reserve(sku: string, storeId: string, quantity: number, requestId: string = crypto.randomUUID()): Promise<StockLevel> {
    const response = await fetch(`${this.baseUrl}/reservations`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku, storeId, quantity, requestId } satisfies ReserveRequest),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (response.status === 409) {
      const body = (await response.json()) as { onHand: number };
      throw new InsufficientStockError(body.onHand);
    }
    if (!response.ok) throw new Error(`Reservation failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel;
  }
}

// At the Store 3 register
const inventory = new InventoryClient("https://inventory.example.internal");

const levels = await inventory.stockFor("CEMENT-40LB");
const elsewhere = levels.filter((l) => l.storeId !== "store-3" && l.onHand >= 30);
console.log(elsewhere.length ? `Try ${elsewhere[0]!.storeId}` : "No other store has 30 bags");

try {
  await inventory.reserve("CEMENT-40LB", "store-3", 10);
} catch (error) {
  if (error instanceof InsufficientStockError) console.log(`Sold out here: ${error.onHand} left`);
  else throw error;
}
```

تعيش قاعدة «لا تبع أبدًا مخزونًا لا تملكه» على الخادم فقط؛ فلا يستطيع صندوق دفع معدّل أو معيب كسرها. ويتيح `requestId` للعميل إعادة محاولة حجز بأمان بعد انتهاء مهلة دون الحجز مرتين، وهي تقنية يتناولها [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/). ويتشارك الجانبان النوعين `StockLevel` و`ReserveRequest`، وهذا عقد البروتوكول معبَّرًا عنه بالشيفرة.

## متى تستخدمه

- حين يجب أن يتشارك عدة مستخدمين أو أجهزة مجموعة بيانات واحدة متسقة حالية.
- حين يجب فرض قواعد الأعمال، أو فحوص الأمن، أو الترخيص في مكان لا يستطيع المستخدم العبث به.
- حين تريد تحديث المنطق مركزيًا دون إعادة نشر كل عميل.
- حين تكون العملاء محدودة الموارد (المتصفحات، والهواتف، والأكشاك، والأجهزة المدمجة) والرفع الثقيل ينتمي إلى عتاد مُدار.
- حين تحتاج إلى تدقيق، ونسخ احتياطي، وتحكم في الوصول مركزي على مورد.

## متى لا تستخدمه

- حين تكون للمشاركين أدوار وموارد متساوية تقريبًا، وسيكون الخادم المركزي عنق الزجاجة الوحيد؛ ففكّر في [معمارية النظير للنظير](../معمارية-النظير-للنظير/).
- حين يجب أن يعمل التطبيق دون اتصال بالكامل لفترات طويلة، ولا تتوفر سلطة مركزية؛ فاستخدم تصاميم محلية أولًا بالنسخ المتماثل، مثل [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/).
- حين يجب أن يدفع الخادم الأحداث إلى مستهلكين كثيرين لحظة حدوثها والعملاء يستمعون في الغالب؛ فـ[المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/) مع [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) تلائم أفضل من الاستطلاع المتكرر.
- حين يحتاج العملاء والخوادم إلى شفافية الموقع، والاكتشاف الديناميكي، وخدمات متنوعة كثيرة؛ فأضف [السمسار](../السمسار/) بينهم.
- حين يعمل كل شيء في عملية واحدة على آلة واحدة. فحد الشبكة يضيف أنماط إخفاق بلا فائدة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نسخة واحدة موثوقة من البيانات المشتركة | الخادم عنق زجاجة، ودون نسخ متماثل، نقطة إخفاق وحيدة |
| القواعد والأمن مفروضة حيث لا يستطيع العملاء تجاوزها | يدفع كل تفاعل زمن استجابة الشبكة وقد يفشل في المنتصف |
| ينشر الخادم والعملاء ويتطورون باستقلال | تحتاج تغييرات البروتوكول إلى إصدارات وتوافق رجعي |
| نموذج ذهني بسيط: من يستدعي من واضح دائمًا | يجب أن تنمو سعة الخادم مع عدد العملاء |
| يمكن أن تكون العملاء رقيقة ورخيصة | العملاء عديمة الفائدة حين يتوقف الخادم أو الشبكة |
| نسخ احتياطي، وتدقيق، وتحكم في الوصول مركزي | يتحمل مشغّلو الخادم كلفة طلبات الجميع |

التوتر المحوري المركزية. فوضع المورد وقواعده في مكان واحد هو ما يجعل البيانات متسقة والقواعد جديرة بالثقة، وهو أيضًا ما يجعل الخادم عنق زجاجة، ومركز كلفة، وهدفًا. وأغلب البنية التحتية الحديثة (موازنات الحمل، ونسخ القراءة، والذاكرات المؤقتة، وشبكات توصيل المحتوى، والتحويل عند الإخفاق) موجودة للحفاظ على البساطة المنطقية لـ«خادم واحد» مع توزيع الحمل ماديًا. وحين لا يكفي حتى ذلك، أو حين لا ينبغي الوثوق بأي طرف بوصفه السلطة المركزية، تكون في أرض النظير للنظير.

## ملاحظات التنفيذ

- **لا تثق بالعميل أبدًا.** تحقق من كل مدخل على الخادم، حتى لو تحقق العميل منه مسبقًا.
- **فضّل معالجة الطلبات عديمة الحالة.** أبقِ حالة الجلسة في الطلب (رمز) أو في مخزن مشترك، حتى تستطيع أي نسخة خدمة أي طلب وتستطيع التوسع أفقيًا.
- **صمّم للإخفاق الجزئي.** يحتاج العملاء إلى [المهلة](../المهلة/) على كل استدعاء، وسلوك [إعادة المحاولة](../إعادة-المحاولة/) حذر، وعمليات متساوية القوة على الخادم.
- **رقّم إصدارات البروتوكول.** أضف حقولًا بدلًا من تغييرها؛ وادعم العملاء القدامى لفترة محددة. فقد تتحدث صناديق الدفع في المتاجر بعد أسابيع من تحديث الخادم.
- **اختر أسلوب التفاعل عن قصد.** [الطلب والرد](../الطلب-والرد/) عبر HTTP هو الافتراضي؛ وأطر [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/) مثل gRPC تجعل الاستدعاءات تبدو محلية، وهذا مريح وقد يخفي كلف الشبكة.
- **شكّل الواجهة البرمجية لكل نوع عميل حين تتباعد.** تجلس [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) أو [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/) على جانب الخادم وتفصّل الاستجابات لعملاء الويب، والجوال، والشركاء.
- **اختبر العقد.** شارك الأنواع أو مخططًا (OpenAPI، أو Protocol Buffers) بين العميل والخادم، وشغّل اختبارات العقود في بناء الاثنين.

## استخدامات معروفة

- الشبكة العنكبوتية العالمية: المتصفحات عملاء وخوادم الويب تجيب عن طلبات HTTP، كما تحدده RFC 9110.
- قواعد البيانات العلائقية مثل PostgreSQL وMySQL: تتصل التطبيقات عملاءً عبر بروتوكول نقل.
- البريد الإلكتروني: تستخدم عملاء البريد SMTP للإرسال وIMAP للقراءة من خوادم البريد.
- نظام أسماء النطاقات: تستعلم المحلّلات من خوادم الأسماء، التي هي نفسها عملاء لخوادم أسماء أخرى.
- نظام X Window: حالة تسمية مقلوبة حيث «الخادم» هو الشاشة على آلة المستخدم والتطبيقات عملاؤه.

## أنماط ذات صلة

- [معمارية النظير للنظير](../معمارية-النظير-للنظير/): البديل المتماثل، حيث كل عقدة عميل وخادم معًا.
- [المعمارية الطبقية](../المعمارية-الطبقية/): البنية الداخلية المعتادة للخادم، وأساس النشر متعدد المستويات.
- [السمسار](../السمسار/): يضيف وسيطًا يحدد مواقع الخوادم ويمرر الطلبات، فيفصل العملاء عن مواقع الخوادم.
- [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/): إحدى طرق استدعاء العملاء للخوادم، تجعل الاستدعاءات البعيدة تبدو محلية.
- [الطلب والرد](../الطلب-والرد/): تبادل الرسائل الأساسي الذي يعتمد عليه العميل والخادم.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول واحدة على جانب الخادم أمام خوادم كثيرة.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): خادم لكل نوع عميل، فيحصل كل عميل على واجهة برمجية مشكّلة له.
- [المهلة](../المهلة/): الدفاع الأول الذي يحتاجه كل عميل ضد خادم بطيء.

## المراجع وقراءات إضافية

- Len Bass وPaul Clements وRick Kazman، *Software Architecture in Practice*، الطبعة الرابعة، Addison-Wesley، 2021. يعامل العميل والخادم نمطًا من أنماط المكوّنات والموصلات.
- Roy Thomas Fielding، «Architectural Styles and the Design of Network-based Software Architectures»، أطروحة دكتوراه، جامعة كاليفورنيا، إرفاين، 2000. يستعرض الفصل 3 العميل والخادم ومتغيراته؛ ويشتق الفصل 5 REST منها. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- David Garlan وMary Shaw، «An Introduction to Software Architecture»، التقرير التقني لجامعة كارنيغي ميلون CMU-CS-94-166، 1994. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، «HTTP Semantics»، RFC 9110، IETF، 2022. <https://www.rfc-editor.org/rfc/rfc9110>
- Andrew S. Tanenbaum وMaarten van Steen، *Distributed Systems: Principles and Paradigms*، الطبعة الثانية، Pearson Prentice Hall، 2007. الفصل 2 عن معماريات الأنظمة.
- Microsoft، «N-tier architecture style»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- ويكيبيديا، «Client-server model». <https://en.wikipedia.org/wiki/Client%E2%80%93server_model>
