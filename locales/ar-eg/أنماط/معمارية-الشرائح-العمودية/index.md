---
title: معمارية الشرائح العمودية
slug: معمارية-الشرائح-العمودية
category: architecture
kind: pattern
summary: نظّم التطبيق حول الميزات أو الطلبات المنفردة، كلٌّ منها شريحة تملك كل شيء من نقطة النهاية حتى الوصول إلى البيانات، بدلًا من الطبقات التقنية الأفقية.
aliases:
  - معمارية الشرائح العمودية
  - شرائح الميزات
  - مجلدات الميزات
  - Vertical Slice Architecture
  - Feature slices
  - Feature folders
tags:
  - code-organization
  - cohesion
  - coupling
  - cqrs
related:
  - المعمارية-الطبقية
  - المعمارية-النظيفة
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - نص-المعاملة
  - الوسيط
  - الكتلة-الأحادية-المعيارية
  - نموذج-النطاق
  - التماسك-العالي
---
# معمارية الشرائح العمودية

## ملخص

تنظّم معمارية الشرائح العمودية التطبيق حسب الميزة بدلًا من الطبقة التقنية. فكل طلب يعالجه النظام، مثل «تقديم طلب» أو «جلب ملخص الطلب»، شريحة تحتوي نموذج مدخلاتها، وتحققها، ومنطقها، ووصولها إلى البيانات، واستجابتها، عادةً في مجلد واحد أو حتى ملف واحد. وتتشارك الشرائح أقل ما يمكن، فتعني إضافة ميزة أو تغييرها لمس شريحة واحدة بدلًا من تحرير كل طبقة.

## أسماء أخرى

شرائح الميزات، ومجلدات الميزات. سمّى جيمي بوغارد النهج ووصفه في مقاله عام 2018 «Vertical Slice Architecture»، بناءً على سنوات من استخدامه مع مكتبته MediatR. وهو مرتبط بـ«التحزيم حسب الميزة» لكنه أضيق منه.

## الغرض

تعظيم [التماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) داخل الميزة وتقليل الاقتران بين الميزات، حتى يكون كل تغيير محليًا وتستطيع كل شريحة استخدام أبسط تطبيق يناسب حاجاتها.

## المشكلة

خذ نظام طلبات طبقيًا نموذجيًا: متحكمات، وخدمات، ومستودعات، وكيانات، كلٌّ في مجلده أو مشروعه. يُطلب منك إضافة «دع العملاء يطبّقون بطاقة هدية عند الدفع». فتضيف نقطة نهاية إلى `OrdersController`، وطريقة إلى `OrderService`، وطريقة إلى `IOrderRepository` وتطبيقها، وخاصية إلى كيان `Order`، وحقلًا إلى `OrderDto`. خمسة ملفات في خمسة مجلدات، أغلبها بمئات الأسطر مسبقًا لأن كل ميزة في مجال الطلبات ظلت تضيف إليها لسنوات.

جعلت الطبقات كل نوع من الشيفرة سهل الإيجاد، لكنها نشرت كل ميزة عبر قاعدة الشيفرة كلها. وتنمو الخدمات المشتركة إلى خليط من الطرق المرتبطة بشكل فضفاض. وتغيير في `OrderService` لدعم بطاقات الهدايا يخاطر بكسر المبالغ المستردة، لأن كليهما يستخدم الطريقة نفسها بعلامة جديدة. والقراءات التي لا تحتاج إلا ثلاثة أعمدة تمر عبر المستودع نفسه وكائن النطاق الغني نفسه كالكتابات المعقدة، فتحمّل تجميعًا وتخطّطه مرتين فقط لعرض قائمة. وقاعدة [المعمارية الطبقية](../المعمارية-الطبقية/) بأن كل طلب يجب أن يمر عبر كل طبقة تضيف طقوسًا لأبسط العمليات.

## السياق والقوى المؤثرة

- **التغييرات عادةً على شكل ميزات.** تصل طلبات المنتج «أضف هذه القدرة»، لا «غيّر طبقة الوصول إلى البيانات».
- **الميزات تختلف في التعقيد.** لا تستحق شاشة بحث ومحرك تسعير البنية نفسها.
- **التجريدات المشتركة تجذب الاقتران.** المستودع أو الخدمة العامة التي تستخدمها كل ميزة تجعل كل ميزة تعتمد على حاجات كل ميزة أخرى.
- **التكرار خطر أيضًا.** دون شيفرة مشتركة، قد ينحرف التحقق أو الحساب نفسه بين الشرائح.
- **تحتاج الفرق إلى أعراف.** الحرية الكاملة داخل كل شريحة قد تجعل قاعدة الشيفرة غير متسقة.
- **الشواغل العابرة ما زالت موجودة.** ينطبق التسجيل، والتخويل، والمعاملات، والتحقق على كل طلب.

## الحل

عامل كل طلب وحدةَ تصميم. لكل أمر (تغيير) وكل استعلام (قراءة)، أنشئ شريحة تملك المسار الكامل من حافة النظام إلى مخزن البيانات والعودة. واجمع ملفات الشريحة معًا، مسمّاة باسم الميزة. وداخل الشريحة، استخدم أي نهج يناسبها: بضعة أسطر SQL لاستعلام بسيط، أو [نموذج النطاق](../نموذج-النطاق/) غنيًا لأمر كثيف القواعد، أو استدعاء خدمة خارجية لشيء آخر.

المشاركون:

- **الطلب**: نوع المدخلات لعملية واحدة، مثل `PlaceOrder` أو `GetOrderSummary`.
- **المعالج**: الشيفرة التي تلبي الطلب. يمكن أن يكون دالة واحدة. وقد يتحدث مباشرة إلى قاعدة البيانات، أو يستدعي كائنات النطاق، أو كليهما.
- **الاستجابة**: نوع المخرجات، مشكّل للمستدعي لا لقاعدة البيانات.
- **المحقق** (اختياري): قواعد المدخلات لذلك الطلب، محفوظة بجانبه.
- **خط المعالجة** (اختياري): سلوكيات عابرة (التسجيل، والتحقق، والتخويل، والمعاملات) مطبقة حول كل معالج، كثيرًا عبر [الوسيط](../الوسيط/) أو برمجيات وسيطة.
- **شيفرة النطاق المشتركة**: كائنات وخدمات نطاق تُستخرج حين تحتاج عدة شرائح حقًا قواعد العمل نفسها. وتنمو من إعادة الهيكلة، لا من الطبقات المسبقة.

يتلاءم النهج طبيعيًا مع [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/)، لأن الأوامر والاستعلامات شرائح منفصلة مسبقًا بنماذج منفصلة. وإرشاد بوغارد أن تبدأ كل شريحة بسيطة، على أسلوب [نص المعاملة](../نص-المعاملة/)، وتعيد الهيكلة نحو نموذج نطاق حين تظهر روائح شيفرة مثل منطق العمل المكرر.

## البنية

```mermaid
flowchart LR
    subgraph PlaceOrder[Place order slice]
      PO1[Endpoint] --> PO2[Validator] --> PO3[Handler] --> PO4[Domain model + repository]
    end
    subgraph GetSummary[Get order summary slice]
      GS1[Endpoint] --> GS2[Handler] --> GS3[Direct SQL query]
    end
    subgraph CancelOrder[Cancel order slice]
      CO1[Endpoint] --> CO2[Handler] --> CO3[Domain model + repository]
    end
    PO4 --> DB[(Database)]
    GS3 --> DB
    CO3 --> DB
```

اقرأ الرسم أعمدةً لا صفوفًا. في تصميم طبقي، سترى أشرطة أفقية (العرض، والعمل، والبيانات) يعبرها كل طلب. وهنا كل طلب عمود رأسي بمساره إلى قاعدة البيانات. وتستخدم شريحتا تقديم الطلب وإلغائه نموذج النطاق نفسه لأنهما تتشاركان قواعد العمل؛ وتتخطاه شريحة الملخص وتقرأ الأعمدة التي تحتاجها بالضبط.

## مثال

هنا مجال ميزة الطلبات منظمًا شرائح. ويحمل تخطيط المجلدات كثيرًا من التصميم:

```text
src/features/orders/
  place-order.ts
  get-order-summary.ts
  cancel-order.ts
  order.ts          // shared domain rules, extracted once two slices needed them
src/infrastructure/
  db.ts
  http.ts
```

تتحقق شريحة الأمر من المدخلات، وتستخدم كائن النطاق لقواعده، وتكتب في معاملة. وكل ما تحتاجه يجلس في ملف واحد.

```typescript
// src/features/orders/place-order.ts
import type { Db } from "../../infrastructure/db.js";
import { DomainError, Order } from "./order.js";

export interface PlaceOrderRequest {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export interface PlaceOrderResponse {
  orderId: string;
  totalCents: number;
}

export async function placeOrder(db: Db, input: unknown): Promise<PlaceOrderResponse> {
  const request = validate(input);

  return db.transaction(async (tx) => {
    const skus = request.lines.map((l) => l.sku);
    const prices = await tx.query<{ sku: string; price_cents: number }>(
      "select sku, price_cents from products where sku = any($1) and active",
      [skus],
    );
    const order = Order.place(request.customerId, request.lines, new Map(prices.map((p) => [p.sku, p.price_cents] as const)));

    await tx.execute(
      "insert into orders (id, customer_id, status, total_cents) values ($1, $2, $3, $4)",
      [order.id, order.customerId, order.status, order.totalCents],
    );
    for (const line of order.lines) {
      await tx.execute(
        "insert into order_lines (order_id, sku, quantity, unit_price_cents) values ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    return { orderId: order.id, totalCents: order.totalCents };
  });
}

// Validation lives with the slice that needs it.
function validate(input: unknown): PlaceOrderRequest {
  const body = input as Partial<PlaceOrderRequest> | null;
  if (typeof body?.customerId !== "string" || body.customerId.length === 0) throw new DomainError("customerId is required");
  if (!Array.isArray(body.lines) || body.lines.length === 0) throw new DomainError("at least one line is required");
  for (const line of body.lines) {
    if (typeof line?.sku !== "string" || !Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new DomainError("each line needs a sku and a positive integer quantity");
    }
  }
  return { customerId: body.customerId, lines: body.lines.map((l) => ({ sku: l.sku, quantity: l.quantity })) };
}
```

شريحة الاستعلام مختلفة عن قصد. لا كائن نطاق، ولا مستودع، وتعيد بالضبط ما تعرضه الشاشة.

```typescript
// src/features/orders/get-order-summary.ts
import type { Db } from "../../infrastructure/db.js";

export interface OrderSummary {
  orderId: string;
  status: string;
  totalCents: number;
  itemCount: number;
  placedAt: string;
}

export async function getOrderSummary(db: Db, orderId: string, customerId: string): Promise<OrderSummary | null> {
  const rows = await db.query<OrderSummary>(
    `select o.id as "orderId", o.status, o.total_cents as "totalCents",
            coalesce(sum(l.quantity), 0)::int as "itemCount", o.created_at as "placedAt"
       from orders o left join order_lines l on l.order_id = o.id
      where o.id = $1 and o.customer_id = $2
      group by o.id`,
    [orderId, customerId],
  );
  return rows[0] ?? null;
}
```

لا يحمل كائن النطاق المشترك إلا القواعد التي تحتاجها أكثر من شريحة، وتوصيل HTTP قائمة رقيقة من المسارات، يشير كلٌّ منها إلى شريحة واحدة.

```typescript
// src/features/orders/order.ts
import { randomUUID } from "node:crypto";

export class DomainError extends Error {}

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    readonly status: "placed" | "canceled",
  ) {}

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  static place(customerId: string, lines: { sku: string; quantity: number }[], prices: Map<string, number>): Order {
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new DomainError("Unknown or inactive SKU " + l.sku);
      return { ...l, unitPriceCents };
    });
    return new Order(randomUUID(), customerId, priced, "placed");
  }
}

// src/infrastructure/http.ts (excerpt)
import { placeOrder } from "../features/orders/place-order.js";
import { getOrderSummary } from "../features/orders/get-order-summary.js";
import type { Db } from "./db.js";

export function routes(db: Db) {
  return {
    "POST /orders": (body: unknown) => placeOrder(db, body),
    "GET /orders/:id": (params: { id: string }, user: { customerId: string }) =>
      getOrderSummary(db, params.id, user.customerId),
  } as const;
}
```

صارت إضافة بطاقات الهدايا تعني إضافة `apply-gift-card.ts` بجانب هذه الملفات ومسارًا واحدًا. ولا يتغير شيء في `get-order-summary.ts`، ولا يحتاج أي شيء خارج مجلد الطلبات إلى المعرفة.

## متى تستخدمه

- حين يصل أغلب العمل ميزات جديدة أو متغيرة، وتريد أن يلمس كل تغيير أقل عدد ممكن من الملفات.
- حين تتفاوت الميزات كثيرًا في التعقيد، وتريد أن تبقى البسيطة بسيطة.
- حين تفصل الأوامر عن الاستعلامات مسبقًا، أو تريد ذلك، وصار نموذج مشترك واحد لكليهما محرجًا.
- حين نمت في قاعدة شيفرة طبقية «خدمات إلهية» ومستودعات عامة تعتمد عليها كل ميزة.
- حين يكون الفريق مرتاحًا لتمييز التكرار وإعادة هيكلة المنطق المشترك إلى الخارج حين يظهر.

## متى لا تستخدمه

- حين يكون التطبيق في الغالب طبقة رقيقة للإنشاء والقراءة والتحديث والحذف (CRUD) فوق قاعدة بيانات بعمليات شبه متطابقة؛ فقد يكون نهج عام أقصر.
- حين يكون الفريق قليل الخبرة في إعادة الهيكلة وسيدع قواعد العمل المكررة تنحرف بين الشرائح.
- حين يهيمن على النطاق ثوابت معقدة متشابكة تلمسها أغلب العمليات؛ فقد يكون نموذج نطاق مركزي قوي مبدأ التنظيم الأفضل، بشرائح فقط عند حافة التطبيق.
- حين تحتاج إلى طبقات تقنية صارمة مفروضة لأسباب تنظيمية أو مؤسسية، مثلًا فرق منفصلة تملك واجهة المستخدم وطبقة البيانات.
- حين تكون قاعدة الشيفرة مكتبة قابلة لإعادة الاستخدام لا تطبيقًا يعالج الطلبات؛ فلا توجد «طلبات» طبيعية للتقطيع حسبها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| التغييرات محلية: ميزة واحدة، مجلد واحد | بعض التكرار عبر الشرائح حتى تُعاد هيكلته إلى الخارج |
| تستطيع كل شريحة استخدام أبسط نهج مناسب | عدم اتساق بين الشرائح إن كانت الأعراف ضعيفة |
| لا خدمات مشتركة تنمو إلى كائنات إلهية | قد تُفوَّت قواعد العمل المشتركة وتنحرف |
| تلائم CQRS طبيعيًا؛ تستطيع الاستعلامات تجاوز نموذج النطاق | تحتاج الشواغل العابرة إلى خط معالجة أو برمجيات وسيطة لتبقى متسقة |
| حذف ميزة سهل: أزل شريحتها | يجب أن يتعلم المطورون المعتادون على الطبقات متى يستخرجون الشيفرة المشتركة |
| يستطيع أعضاء الفريق الجدد فهم ميزة واحدة من الطرف إلى الطرف | أصعب في تبديل البنية التحتية بالجملة، لأن الشرائح تستخدمها مباشرة |

التوتر المحوري بين المحلية وإعادة الاستخدام. تدفعك المعماريات الطبقية والنظيفة إلى تعريف تجريدات قابلة لإعادة الاستخدام مسبقًا، ما يُبقي الشيفرة متسقة لكنه يربط الميزات عبر تلك التجريدات. وتدفعك الشرائح العمودية إلى إبقاء كل شيء محليًا، ما يفصل الميزات لكنه يخاطر بالتكرار. ويحسمه نهج الشرائح بتأجيل إعادة الاستخدام: اكتب كل شريحة بوضوح، ثم استخرج منطق النطاق المشترك حين يظهر تكرار حقيقي ([قاعدة الثلاثة](../قاعدة-الثلاثة/) استدلال مفيد). ولا يعمل ذلك إلا إن أجريت إعادة الهيكلة فعلًا.

## ملاحظات التنفيذ

- **سمِّ الشرائح بأسماء السلوك.** `place-order`، و`cancel-order`، و`get-order-summary`، لا `order-service`.
- **أبقِ الشواغل العابرة في خط معالجة.** ينتمي التخويل، والتحقق، والتسجيل، والمعاملات إلى البرمجيات الوسيطة أو سلوكيات الوسيط حتى لا تعيد كل شريحة اختراعها.
- **اجمع حسب مجال الميزة.** مجلد لكل مجال عمل (الطلبات، والفوترة، والفهرس) بشرائح داخله يُبقي الشجرة قابلة للتنقل. وكثيرًا ما تصبح هذه المجالات وحدات [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/).
- **استخرج شيفرة النطاق عن قصد.** حين تحتاج شريحتان الثابت نفسه، انقله إلى كائن أو دالة نطاق، كما تفعل `Order.place` أعلاه.
- **اختبر على مستوى الشريحة.** اختبارات التكامل التي ترسل طلبًا إلى معالج وتفحص قاعدة البيانات تمنح ثقة عالية بمحاكاة قليلة، لأن الشريحة وحدة السلوك.
- **الشرائح العمودية متوافقة مع المنافذ والمحوّلات.** ما زلت تستطيع إبقاء البنية التحتية خلف واجهات حيث يُثمر ذلك؛ والفرق أن الشيفرة منظمة حسب الميزة أولًا.

## استخدامات معروفة

- تُستخدم MediatR، مكتبة جيمي بوغارد لـ.NET، على نطاق واسع لتطبيق الشرائح العمودية بطلب، ومعالج، وسلوكيات خط معالجة.
- تعرض تطبيقات ContosoUniversity النموذجية لبوغارد على GitHub النهج في ASP.NET Core.
- تطبّق فرق كثيرة التنظيم نفسه في قواعد شيفرة Node.js وJava مجلداتِ ميزات، أحيانًا مع وسيط وأحيانًا مع دوال عادية كما في المثال أعلاه.

## أنماط ذات صلة

- [المعمارية الطبقية](../المعمارية-الطبقية/): التنظيم الأفقي الذي تتفاعل الشرائح العمودية ضده.
- [المعمارية النظيفة](../المعمارية-النظيفة/): تتمحور أيضًا حول حالات الاستخدام، لكنها تفرض طبقات وتجريدات متحدة المركز حولها؛ وترخي الشرائح العمودية تلك القواعد داخل كل ميزة.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): تصبح الأوامر والاستعلامات شرائح منفصلة بنماذج منفصلة.
- [نص المعاملة](../نص-المعاملة/): نقطة البداية البسيطة لشرائح كثيرة.
- [نموذج النطاق](../نموذج-النطاق/): حيث تنتقل قواعد العمل المشتركة حين تحتاجها الشرائح.
- [الوسيط](../الوسيط/): آلية شائعة لتوزيع الطلبات على معالجات الشرائح بخط معالجة مشترك.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): تجمع الشرائح في وحدات بحدود مفروضة.
- [الأنظمة المكتفية ذاتيًا](../الأنظمة-المكتفية-ذاتيًا/): فكرة «املك الحزمة كاملة لشاغل واحد» نفسها، على مستوى تطبيقات كاملة.

## المراجع وقراءات إضافية

- Jimmy Bogard، «Vertical Slice Architecture»، jimmybogard.com، 2018. <https://www.jimmybogard.com/vertical-slice-architecture/>
- Jimmy Bogard، نموذج ContosoUniversity بـRazor Pages والشرائح العمودية، GitHub. <https://github.com/jbogard/ContosoUniversityDotNetCore-Pages>
- Martin Fowler، «PresentationDomainDataLayering»، martinfowler.com، 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، لنص المعاملة ونموذج النطاق.
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017.
- Greg Young، «CQRS Documents»، 2010. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler، «CQRS»، martinfowler.com، 2011. <https://martinfowler.com/bliki/CQRS.html>
