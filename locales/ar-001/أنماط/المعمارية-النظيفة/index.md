---
title: المعمارية النظيفة
slug: المعمارية-النظيفة
category: architecture
kind: pattern
summary: نظّم النظام دوائر متحدة المركز من الكيانات، وحالات الاستخدام، ومحوّلات الواجهات، وأطر العمل، بتبعيات شيفرة مصدرية لا تشير إلا إلى الداخل، فلا تعتمد قواعد العمل أبدًا على تفاصيل التسليم أو التخزين.
aliases:
  - المعمارية النظيفة
  - Clean Architecture
tags:
  - architecture-style
  - dependency-inversion
  - testability
  - use-cases
related:
  - المعمارية-السداسية
  - معمارية-البصلة
  - المعمارية-الطبقية
  - مبدأ-عكس-التبعية
  - الكائن-المتواضع
  - مبدأ-التبعيات-المستقرة
  - معمارية-الشرائح-العمودية
  - كائن-نقل-البيانات
---
# المعمارية النظيفة

## ملخص

المعمارية النظيفة توليف روبرت سي. مارتن لـ[المعمارية السداسية](../المعمارية-السداسية/)، و[معمارية البصلة](../معمارية-البصلة/)، ومعماريات مشابهة في نموذج واحد من الدوائر متحدة المركز: الكيانات في المركز، ثم حالات الاستخدام، ثم محوّلات الواجهات، ثم أطر العمل والمشغّلات. وقاعدتها الحاكمة الوحيدة، قاعدة التبعية، تقول إن تبعيات الشيفرة المصدرية لا تشير إلا إلى الداخل. وتعبر البيانات الحدود بنى بسيطة، ويتدفق التحكم إلى الخارج عبر واجهات تعرّفها الدوائر الداخلية، فيمكن اختبار قواعد العمل، ونشرها، والاستدلال عليها دون إطار الويب، أو قاعدة البيانات، أو واجهة المستخدم.

## الغرض

إنتاج أنظمة مستقلة عن أطر العمل، وقابلة للاختبار دون عناصر خارجية، ومستقلة عن واجهة المستخدم، ومستقلة عن قاعدة البيانات، ومستقلة عن أي جهة خارجية، بترتيب السياسة والتفاصيل بحيث تعتمد التفاصيل دائمًا على السياسة.

## المشكلة

خذ ميزة حجز المخزون في نظام مستودعات. حين يدفع العميل، يجب أن يحجز النظام الكمية المطلوبة من كل صنف، ويرفض إن نقص المخزون، ويحترم قاعدة تحتفظ بجزء من المخزون مخزونًا احتياطيًا للعملاء ذوي الأولوية العالية.

في الشيفرة الحالية، يعيش منطق الحجز في إجراء متحكم في إطار ويب. يقرأ كائنات طلبات الإطار، ويستدعي ORM لقفل الصفوف، ويطبّق قاعدة الاحتياطي ضمنيًا، وينسّق استجابة JSON برموز حالة HTTP، ويسجّل عبر مسجّل الإطار. وتحتاج القاعدة نفسها مهمة دفعية ليلية تعيد حجز المخزون للطلبات المتأخرة، فتستدعي المهمة الدفعية إجراء المتحكم بكائن طلب زائف. وتغيير شكل الاستجابة يخاطر بتغيير القاعدة. وترقية الإطار تعني لمس منطق العمل. واختبار قاعدة الاحتياطي يشغّل الإطار كله.

السؤال الذي تجيب عنه كل معمارية هو أي الأجزاء تعتمد على أيها. وهنا، تعتمد الشيفرة الأهم (القاعدة) على أقل التفاصيل أهمية (الإطار، وORM، وشكل JSON)، فيتموج كل تغيير في التفاصيل إلى القاعدة.

## السياق والقوى المؤثرة

- **السياسة أعلى قيمة وأكثر استقرارًا من التفاصيل.** تتغير قواعد العمل لأسباب عمل؛ وتتغير أطر العمل وقواعد البيانات لأسباب تقنية.
- **ينبغي أن تكون حالات الاستخدام مرئية.** ينبغي أن يرى من يقرأ قاعدة الشيفرة «حجز المخزون» و«تحرير الحجز»، لا «المتحكمات» و«النماذج».
- **عدة آليات تسليم تتشارك القواعد نفسها.** يستدعي الويب، والمهام الدفعية، ومستهلكو الرسائل، والاختبارات كلها حالات الاستخدام نفسها.
- **منطق العرض صعب الاختبار** حين يكون متشابكًا مع مجموعة أدوات واجهة المستخدم.
- **الحدود مكلفة.** يضيف كل حد واجهات وبنى بيانات؛ ومجموعة كاملة من الحدود لكل ميزة قد تضاعف الشيفرة.
- **أطر العمل تريد امتلاك شيفرتك.** الوراثة من أصناف الإطار الأساسية تربط قواعدك بعمر الإطار.

## الحل

رتّب النظام في أربع دوائر متحدة المركز (يؤكد مارتن أن الأربع نموذجية، لا إلزامية) والتزم **قاعدة التبعية**: لا شيء في دائرة داخلية يمكن أن يعرف أي شيء عن شيء في دائرة خارجية، بما في ذلك أسماء الدوال، والأصناف، وصيغ البيانات.

- **الكيانات**: قواعد العمل على مستوى المؤسسة. كائنات أو دوال ستوجد حتى لو لم توجد برمجيات لأتمتتها، مثل «لا يمكن أن ينخفض صنف مخزون تحت مخزونه الاحتياطي للعملاء العاديين».
- **حالات الاستخدام**: قواعد العمل الخاصة بالتطبيق. تنسّق كل حالة استخدام (متفاعل) الكيانات لتحقيق هدف مستخدم واحد، وتعرّف واجهات الحدود التي تحتاجها.
- **محوّلات الواجهات**: تحوّل البيانات بين الشكل المناسب لحالات الاستخدام والشكل المناسب للجهات الخارجية. تعيش هنا المتحكمات، والمقدِّمات، ونماذج العرض، والبوابات (تطبيقات المستودعات).
- **أطر العمل والمشغّلات**: إطار الويب، وقاعدة البيانات، ووسيط الرسائل، ومجموعة أدوات واجهة المستخدم. في الغالب شيفرة لاصقة.

يتبع عبور الحدود وصفة ثابتة:

- يحوّل **المتحكم** طلبًا واردًا إلى **نموذج طلب** عادي ويستدعي حالة الاستخدام عبر **حد مدخلاتها** (واجهة).
- تؤدي حالة الاستخدام عملها وتمرر **نموذج استجابة** عاديًا إلى **حد مخرجاتها** (واجهة أخرى)، يطبّقه **مقدِّم** في دائرة المحوّلات.
- يحوّل المقدِّم نموذج الاستجابة إلى **نموذج عرض**: نصوص وعلامات جاهزة للعرض. والعرض نفسه [الكائن المتواضع](../الكائن-المتواضع/) لا يفعل إلا نسخ حقول نموذج العرض إلى الشاشة.
- حين تحتاج حالة استخدام إلى بيانات، تستدعي واجهة **بوابة** تملكها؛ ويطبّقها محوّل. وهذا [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/) مجددًا، وهو كيف يمكن أن يتدفق التحكم إلى الخارج بينما تشير التبعيات إلى الداخل.

ما يميّز المعمارية النظيفة عن أسلافها في الغالب هذه المعالجة الصريحة للحد: دوائر مسمّاة، ونماذج طلب واستجابة هي [كائن نقل البيانات](../كائن-نقل-البيانات/) عادية، والمقدِّم في طريق الخروج.

## البنية

```mermaid
flowchart LR
    subgraph FD["Frameworks and drivers"]
        Web[HTTP server]
        DB[(Database)]
    end
    subgraph IA["Interface adapters"]
        Ctrl[ReserveStockController]
        Pres[ReserveStockPresenter]
        Gw[SqlStockGateway]
    end
    subgraph UC["Use cases"]
        In[[ReserveStockInput]]
        Int[ReserveStockInteractor]
        Out[[ReserveStockOutput]]
        GwI[[StockGateway]]
    end
    subgraph EN["Entities"]
        Item[StockItem]
    end
    Web --> Ctrl --> In
    Int -. implements .-> In
    Int --> Item
    Int --> Out
    Pres -. implements .-> Out
    Int --> GwI
    Gw -. implements .-> GwI
    Gw --> DB
```

كل سهم مصمت يعبر حد دائرة يشير إلى الداخل، نحو الكيانات. وسهما «يطبّق» المنقطان من دائرة المحوّلات إلى دائرة حالات الاستخدام هما ما يجعل تدفق التحكم إلى الخارج ممكنًا: يستدعي المتفاعل `ReserveStockOutput` و`StockGateway`، اللذين يملكهما، وتوفّر دائرة المحوّلات التطبيقات.

## مثال

تحمل الكيانات القواعد التي ستكون صحيحة في أي تطبيق للعمل.

```typescript
// entities/stock-item.ts
export type CustomerTier = "standard" | "priority";

export class StockItem {
  constructor(readonly sku: string, private onHand: number, private reserved: number, readonly safetyBuffer: number) {}

  available(tier: CustomerTier): number {
    const free = this.onHand - this.reserved;
    return tier === "priority" ? free : Math.max(0, free - this.safetyBuffer);
  }

  reserve(quantity: number, tier: CustomerTier): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
    if (quantity > this.available(tier)) throw new InsufficientStock(this.sku, quantity, this.available(tier));
    this.reserved += quantity;
  }

  snapshot() {
    return { sku: this.sku, onHand: this.onHand, reserved: this.reserved, safetyBuffer: this.safetyBuffer };
  }
}

export class InsufficientStock extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Insufficient stock for ${sku}`);
  }
}
```

تعرّف دائرة حالات الاستخدام حدودها وبنى بياناتها العادية، ثم تطبّق المتفاعل.

```typescript
// use-cases/reserve-stock.ts
import { type CustomerTier, InsufficientStock, type StockItem } from "../entities/stock-item.js";

export interface ReserveStockRequest { orderId: string; tier: CustomerTier; lines: { sku: string; quantity: number }[] }
export type ReserveStockResponse =
  | { kind: "reserved"; orderId: string; lines: { sku: string; quantity: number; remaining: number }[] }
  | { kind: "insufficient"; orderId: string; sku: string; requested: number; available: number }
  | { kind: "unknown-sku"; orderId: string; sku: string };

export interface ReserveStockInput { reserve(request: ReserveStockRequest): Promise<void> }
export interface ReserveStockOutput { present(response: ReserveStockResponse): void }

export interface StockGateway {
  // Loads items and runs the callback atomically; saves them if it returns normally.
  withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T>;
}

export class ReserveStockInteractor implements ReserveStockInput {
  constructor(private readonly stock: StockGateway, private readonly output: ReserveStockOutput) {}

  async reserve(request: ReserveStockRequest): Promise<void> {
    const skus = request.lines.map((l) => l.sku);
    try {
      const response = await this.stock.withItems(skus, (items): ReserveStockResponse => {
        const missing = skus.find((sku) => !items.has(sku));
        if (missing) return { kind: "unknown-sku", orderId: request.orderId, sku: missing };
        for (const line of request.lines) items.get(line.sku)!.reserve(line.quantity, request.tier);
        return {
          kind: "reserved",
          orderId: request.orderId,
          lines: request.lines.map((l) => ({ ...l, remaining: items.get(l.sku)!.available("standard") })),
        };
      });
      this.output.present(response);
    } catch (error) {
      if (!(error instanceof InsufficientStock)) throw error;
      this.output.present({ kind: "insufficient", orderId: request.orderId, sku: error.sku, requested: error.requested, available: error.available });
    }
  }
}
```

تترجم محوّلات الواجهات إلى الداخل والخارج. وينتج المقدِّم نموذج عرض بكل شيء منسّق مسبقًا، فلا قرارات للعرض.

```typescript
// adapters/reserve-stock-web.ts
import type { ReserveStockInput, ReserveStockOutput, ReserveStockResponse } from "../use-cases/reserve-stock.js";

export interface ReserveStockViewModel { status: number; body: { ok: boolean; message: string; lines?: string[] } }

export class ReserveStockPresenter implements ReserveStockOutput {
  viewModel: ReserveStockViewModel = { status: 500, body: { ok: false, message: "No response" } };

  present(response: ReserveStockResponse): void {
    switch (response.kind) {
      case "reserved":
        this.viewModel = {
          status: 200,
          body: { ok: true, message: `Stock reserved for ${response.orderId}`, lines: response.lines.map((l) => `${l.sku} x${l.quantity} (${l.remaining} left)`) },
        };
        break;
      case "insufficient":
        this.viewModel = { status: 409, body: { ok: false, message: `Only ${response.available} of ${response.sku} available, ${response.requested} requested` } };
        break;
      case "unknown-sku":
        this.viewModel = { status: 404, body: { ok: false, message: `Unknown product ${response.sku}` } };
        break;
    }
  }
}

export class ReserveStockController {
  constructor(private readonly useCase: ReserveStockInput) {}

  async handle(json: unknown, customerTier: "standard" | "priority"): Promise<void> {
    const body = json as { order_id?: string; items?: { sku: string; qty: number }[] };
    if (!body.order_id || !Array.isArray(body.items)) throw new TypeError("order_id and items are required");
    await this.useCase.reserve({ orderId: body.order_id, tier: customerTier, lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty })) });
  }
}
```

في الدائرة الخارجية، يجمّع معالج طلبات متحكمًا ومقدِّمًا لكل طلب وينسخ نموذج العرض إلى استجابة HTTP. والبوابة هنا في الذاكرة؛ وستقفل نسخة SQL الصفوف بـ`SELECT ... FOR UPDATE` داخل `withItems`.

```typescript
// main.ts
import { StockItem } from "./entities/stock-item.js";
import { ReserveStockInteractor, type StockGateway } from "./use-cases/reserve-stock.js";
import { ReserveStockController, ReserveStockPresenter } from "./adapters/reserve-stock-web.js";

class InMemoryStockGateway implements StockGateway {
  private readonly items = new Map([
    ["KETTLE-01", new StockItem("KETTLE-01", 40, 0, 10)],
    ["TOASTER-02", new StockItem("TOASTER-02", 5, 0, 5)],
  ]);
  async withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T> {
    const found = new Map(skus.flatMap((s) => (this.items.has(s) ? [[s, this.items.get(s)!] as const] : [])));
    return work(found);
  }
}

const gateway = new InMemoryStockGateway();

export async function handleReserve(request: Request): Promise<Response> {
  const presenter = new ReserveStockPresenter();
  const controller = new ReserveStockController(new ReserveStockInteractor(gateway, presenter));
  const tier = request.headers.get("x-customer-tier") === "priority" ? "priority" : "standard";
  await controller.handle(await request.json(), tier);
  return Response.json(presenter.viewModel.body, { status: presenter.viewModel.status });
}

const res = await handleReserve(new Request("http://localhost/reservations", {
  method: "POST",
  body: JSON.stringify({ order_id: "ord_501", items: [{ sku: "TOASTER-02", qty: 1 }] }),
}));
console.log(res.status, await res.json()); // 409: the whole toaster stock is the safety buffer
```

تحصل مهمة الطلبات المتأخرة الليلية على متحكمها ومقدِّمها (ربما واحد يكتب سطر تقرير) حول المتفاعل نفسه. وتُختبر قاعدة الاحتياطي ببناء `StockItem`، دون إشراك أي إطار. (يجب أن تتراجع بوابة الإنتاج عن الحجوزات إن رمت `work` استثناءً في منتصف طلب متعدد البنود؛ وتتخطى النسخة في الذاكرة ذلك للإيجاز.)

## متى تستخدمه

- حين تكون قواعد العمل جوهرية وستعيش أطول من إطار العمل، أو قاعدة البيانات، أو واجهة المستخدم الحالية.
- حين تُستدعى حالات الاستخدام نفسها من عدة آليات تسليم.
- حين تريد أن تكشف بنية الشيفرة ما يفعله النظام، منظمة حول حالات الاستخدام.
- حين يكون منطق العرض (التنسيق، وتخطيط الحالات، ورسائل الأخطاء) معقدًا بما يكفي ليستحق اختباراته.
- حين تحتاج الفرق إلى قواعد واضحة عما يمكن أن يستورد ماذا، قابلة للفرض بالأدوات.

## متى لا تستخدمه

- في خدمات CRUD البسيطة حيث حالات الاستخدام «احفظ هذا الصف» و«اقرأ ذلك الصف». فأربع دوائر من التخطيط لكلٍّ منها ستكون في الغالب شيفرة متكررة.
- في النماذج الأولية والأدوات قصيرة العمر.
- حين تُغرق مجموعات نموذج الطلب، ونموذج الاستجابة، والمقدِّم، ونموذج العرض الكاملة لكل حالة استخدام فريقًا صغيرًا. ويناقش مارتن نفسه الحدود الجزئية خيارًا أرخص.
- حين تمنحك أعراف إطار عمل أغلب القيمة ويُستبعد أن يستبدله الفريق. فلمحاربة الإطار كلفته.
- حين تتغير الميزات شرائح عمودية كاملة وتضيف الحلقات الأفقية المشتركة احتكاكًا؛ ففكّر في [معمارية الشرائح العمودية](../معمارية-الشرائح-العمودية/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| قواعد العمل قابلة للاختبار دون أطر عمل، أو واجهة مستخدم، أو قاعدة بيانات | أنواع صغيرة كثيرة لكل حالة استخدام: طلب، واستجابة، وحدود، ومقدِّم، ونموذج عرض |
| تصبح أطر العمل وقواعد البيانات تفاصيل قابلة للاستبدال | التخطيط بين الدوائر متكرر وسهل الخطأ الدقيق |
| حالات الاستخدام صريحة وسهلة الإيجاد | حدود المخرجات مع المقدِّمات تبدو غير طبيعية في شيفرة الطلب والاستجابة |
| قاعدة واحدة بسيطة قابلة للفحص عن التبعيات | تفرط الفرق في تطبيقها على الميزات التافهة |
| تجعل المقدِّمات منطق العرض قابلًا للاختبار | عدم المباشرة يجعل مسارات الشيفرة أطول تتبعًا |

التوتر المحوري بين الحماية والطقوس. فكل حد يمنع تفصيلًا من التسرب إلى السياسة، وكل حد يحتاج إلى واجهاته وبنى بياناته. ونصيحة مارتن نفسه أن على المعماريين الحكم أين تستحق الحدود الكاملة، وأن تُوازن كلفة الحد مقابل كلفة عدم وجوده. ارسم حدودًا كاملة حول التفاصيل المتقلبة والمكلفة (الاستمرارية، والتسليم، والخدمات الخارجية) وكن مستعدًا لدمجها للميزات الصغيرة المستقرة.

## ملاحظات التنفيذ

- **التبعيات، لا الاستدعاءات، تعرّف القاعدة.** يستدعي المتفاعل المقدِّم، ومع ذلك لا يعتمد عليه. افحص الاستيرادات، لا رسوم الاستدعاءات.
- **أبقِ نماذج الطلب والاستجابة عادية.** لا تمرر الكيانات أو صفوف ORM عبر الحدود؛ مرّر بنى بيانات مشكّلة لحالة الاستخدام.
- **يمكن أن تحل قيمة مرجعة محل حد المخرجات.** في خدمات TypeScript، تجعل فرق كثيرة المتفاعل يعيد نموذج الاستجابة وتدع المتحكم يسلّمه إلى مقدِّم. وما زالت قاعدة التبعية صامدة؛ ولا تخسر إلا قدرة حالة الاستخدام على العرض أكثر من مرة.
- **افرض بالأدوات.** ضع الدوائر في حزم منفصلة أو أضف قواعد فحص لحدود الاستيراد، وفكّر في [مبدأ التبعيات المستقرة](../مبدأ-التبعيات-المستقرة/) عند تقرير أين تذهب الشيفرة المشتركة.
- **نظّم حسب حالة الاستخدام، لا حسب الدائرة وحدها.** داخل كل دائرة، اجمع الملفات حسب الميزة حتى تقول المجلدات العليا «الحجوزات» و«الفوترة»، وهو ما يسمّيه مارتن معمارية صارخة.
- **اعرف العائلة.** لـ[المعمارية السداسية](../المعمارية-السداسية/) داخل وخارج بمنافذ. وتسمّي [معمارية البصلة](../معمارية-البصلة/) حلقات حول نموذج نطاق. وتسمّي المعمارية النظيفة أربع دوائر وتوضح كيف تعبرها البيانات. والفكرة المشتركة قاعدة التبعية نحو الداخل، فالشيفرة التي تتبع واحدة تكون عادةً قريبة من الأخريات.

## استخدامات معروفة

- قدّم روبرت سي. مارتن النموذج في تدوينة «The Clean Architecture» عام 2012 ووسّعه في كتابه بالاسم نفسه عام 2017.
- يصف إرشاد معمارية .NET من Microsoft المعمارية النظيفة وعلاقتها بالسداسية والبصلة، مستخدمًا تطبيق eShopOnWeb المرجعي.
- لدليل Android الرسمي لمعمارية التطبيقات طبقة نطاق من حالات الاستخدام، وكثيرًا ما تتبع قوالب المجتمع لـAndroid وiOS المعمارية النظيفة صراحةً.

## أنماط ذات صلة

- [المعمارية السداسية](../المعمارية-السداسية/): أحد الأسلاف التي يستشهد بها مارتن؛ تقابل المنافذ والمحوّلات الحدود ودائرة المحوّلات.
- [معمارية البصلة](../معمارية-البصلة/): سلف آخر، بالحلقات نفسها تقريبًا والقاعدة نفسها نحو الداخل.
- [المعمارية الطبقية](../المعمارية-الطبقية/): الأسلوب المكدس التقليدي الذي تعكس المعمارية النظيفة تبعيته الهابطة على قاعدة البيانات.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): الآلية لكل تدفق تحكم إلى الخارج.
- [الكائن المتواضع](../الكائن-المتواضع/): النمط وراء المقدِّمات والعروض البكماء.
- [مبدأ التبعيات المستقرة](../مبدأ-التبعيات-المستقرة/): القاعدة على مستوى المكوّنات التي تعبّر عنها قاعدة التبعية للمعمارية.
- [معمارية الشرائح العمودية](../معمارية-الشرائح-العمودية/): بديل ينظّم حسب الميزة أولًا ويتشارك طبقات أقل.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): شكل نماذج الطلب والاستجابة العابرة للحدود.

## المراجع وقراءات إضافية

- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin، «The Clean Architecture»، The Clean Code Blog، 2012. <https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html>
- Alistair Cockburn، «Hexagonal architecture»، alistair.cockburn.us، 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Jeffrey Palermo، «The Onion Architecture: part 1»، jeffreypalermo.com، 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Ivar Jacobson وMagnus Christerson وPatrik Jonsson وGunnar Övergaard، *Object-Oriented Software Engineering: A Use Case Driven Approach*، Addison-Wesley، 1992. مصدر تقسيم الكيان والتحكم والحد الذي ينسبه مارتن إليه.
- Microsoft، «Common web application architectures»، أدلة معمارية .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Tom Hombergs، *Get Your Hands Dirty on Clean Architecture*، Packt، 2019.
- ويكيبيديا، «Dependency inversion principle». <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
