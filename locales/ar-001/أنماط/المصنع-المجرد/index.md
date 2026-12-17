---
title: المصنع المجرد
slug: المصنع-المجرد
category: object-oriented-design
kind: pattern
summary: قدِّم واجهة واحدة لإنشاء عائلة كاملة من الكائنات المترابطة، فتحصل شيفرة العميل على مجموعة متوافقة دون أن تسمّي أي صنف ملموس.
aliases:
  - المصنع المجرد
  - العُدّة
  - Abstract Factory
  - Kit
tags:
  - gof
  - creational
  - polymorphism
  - dependency-inversion
related:
  - طريقة-المصنع
  - الباني
  - النموذج-الأولي
  - المفرد
  - الجسر
  - حقن-التبعيات
  - الإضافة
  - مبدأ-عكس-التبعية
---
# المصنع المجرد

## ملخص

يمنح المصنع المجرد شيفرةَ العميل كائنًا واحدًا مهمته إنشاء عائلة من المنتجات المترابطة: اتصال وأمر مطابق له، أو زر وشريط تمرير مطابق له، أو عميل تحصيل ومتحقق مطابق من خطافات الويب. يطلب العميل كل منتج من المصنع عبر واجهة، ولا يسمّي أي صنف ملموس أبدًا. استبدل المصنع تستبدل العائلة كلها دفعة واحدة، مع ضمان أن القطع تتلاءم معًا.

## أسماء أخرى

العُدّة (Kit). يذكر كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) (الذي يُسمّى غالبًا كتاب «عصابة الأربعة» أو GoF) اسم Kit بديلًا، نسبةً إلى أصناف «WidgetKit» في مجموعة أدوات InterViews التي ألهمت النمط.

## الغرض

توفير واجهة لإنشاء عائلات من الكائنات المترابطة أو المتعلقة ببعضها دون تحديد أصنافها الملموسة. والتركيز هنا على كلمة «عائلات»: مصنع واحد، ومنتجات عدة، وقاعدة تقضي بألا تخلط أبدًا بين منتجات من عائلات مختلفة.

## المشكلة

لنفترض أنك تدير خدمة المدفوعات لسوق إلكترونية. بدأت بمزوّد دفع واحد. والآن يريد قسم المالية مزوّدًا ثانيًا لعملاء أوروبا، وتحتاج مجموعة الاختبارات إلى مزوّد مزيّف لا يلمس الشبكة أبدًا. يجلب كل مزوّد ثلاثة أشياء تستخدمها شيفرتك: عميلًا يحصّل المبالغ، وعميلًا يصدر المبالغ المستردة، ومتحققًا يفحص التوقيع على خطافات الويب الواردة.

هذه الكائنات الثلاثة ليست مستقلة. فهي تتشارك بيانات الاعتماد وإصدار واجهة برمجة التطبيقات وعنوان URL الأساسي. واسترداد يُصدَر عبر المزوّد B لمبلغ حصّله المزوّد A يفشل في أحسن الأحوال، ويجلب لك تذكرة دعم في أسوئها. وخطاف ويب من المزوّد A يُتحقق منه بنظام توقيع المزوّد B يُرفض، فتبقى الطلبات دون دفع.

تختار النسخة الأولى من الشيفرة كل قطعة على حدة:

```typescript
const charges = region === "eu" ? new ContosoChargeClient(cfg) : new NorthwindChargeClient(cfg);
// ...200 lines later, in another file
const refunds = provider === "contoso" ? new ContosoRefundClient(cfg) : new NorthwindRefundClient(cfg);
// ...and in the webhook handler
const verifier = process.env.PAYMENTS === "contoso" ? new ContosoVerifier(secret) : new NorthwindVerifier(secret);
```

ثلاث جمل شرطية، وثلاث رايات مختلفة، ولا شيء يمنعها من التعارض. وإضافة المزوّد المزيّف تعني البحث عن كل واحدة منها. وإضافة مزوّد حقيقي ثالث تعني تكرار ذلك. هذه هي [جراحة البندقية](../جراحة-البندقية/)، والخطأ الذي تستدعيه (زوج غير متطابق) لا يظهر إلا في بيئة الإنتاج.

## السياق والقوى المؤثرة

- **المنتجات تأتي في عائلات.** بعض الكائنات لا تعمل بشكل صحيح إلا مع أشقائها، ويجب ألا يجمع النظام أبدًا بين أعضاء من عائلات مختلفة.
- **تُختار العائلة مرة واحدة.** تحدد التهيئة أو المستأجر أو المنطقة أو بيئة الاختبار العائلةَ عند بدء التشغيل أو لكل طلب؛ وبقية الشيفرة لا ينبغي أن تهتم.
- **ينبغي أن تعتمد شيفرة العميل على التجريدات.** ينبغي أن يتحدث منطق الأعمال إلى «عميل استرداد»، لا إلى «عميل استرداد Contoso»، وفقًا لـ[مبدأ عكس التبعية](../مبدأ-عكس-التبعية/).
- **تصل عائلات جديدة أكثر مما تصل أنواع منتجات جديدة.** إضافة مزوّد أمر شائع. أما إضافة نوع رابع من الكائنات يجب أن يوفره كل مزوّد فأمر نادر.
- **تفاصيل الإنشاء فوضوية.** تحتاج كل عائلة إلى بيانات اعتمادها وعناوينها وإعداداتها، وتريد أن تكون هذه المعرفة في مكان واحد.
- **لكل واجهة ثمن.** واجهة مصنع إضافة إلى مصنع ملموس لكل عائلة شيفرةٌ حقيقية تحتاج إلى صيانة.

## الحل

صرّح بواجهة مصنع مجرد فيها طريقة إنشاء واحدة لكل نوع منتج. اكتب مصنعًا ملموسًا واحدًا لكل عائلة؛ ينشئ كل منها منتجات عائلته فقط، مبنية بالتهيئة المشتركة لتلك العائلة. يتلقى العميل مصنعًا (عادةً عبر المُنشئ) ويطلب منه المنتجات، ولا يرى إلا واجهات المنتجات.

المشاركون هم:

- **المصنع المجرد**: يصرّح بطرق الإنشاء، مثل `PaymentProviderFactory` مع `createChargeClient()` و`createRefundClient()` و`createWebhookVerifier()`.
- **المصانع الملموسة**: واحد لكل عائلة، مثل `NorthwindFactory` و`ContosoFactory` و`FakePaymentsFactory`.
- **المنتجات المجردة**: واجهة واحدة لكل نوع منتج، مثل `ChargeClient`.
- **المنتجات الملموسة**: التطبيقات الخاصة بكل عائلة.
- **العميل**: شيفرة لا تستخدم إلا المصنع المجرد والمنتجات المجردة.

غالبًا ما تكون كل طريقة إنشاء في المصنع المجرد [طريقة المصنع](../طريقة-المصنع/). والفرق في الحجم والغاية: طريقة المصنع تنشئ منتجًا واحدًا ويعيد تعريفها صنفٌ فرعي، بينما المصنع المجرد كائن تمرّره هنا وهناك ينشئ مجموعة منسّقة. ويقوم التصميم كله على [تعدد الأشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)): يستدعي العميل `createRefundClient()`، والمصنع الذي يحمله يقرر أي صنف يجيب.

## البنية

```mermaid
classDiagram
    class PaymentProviderFactory {
        <<interface>>
        +createChargeClient() ChargeClient
        +createRefundClient() RefundClient
        +createWebhookVerifier() WebhookVerifier
    }
    class NorthwindFactory
    class ContosoFactory
    class ChargeClient {
        <<interface>>
        +capture(req) Promise~ChargeResult~
    }
    class RefundClient {
        <<interface>>
        +refund(chargeId, amount) Promise~RefundResult~
    }
    class WebhookVerifier {
        <<interface>>
        +verify(body, signature) boolean
    }
    class PaymentService
    PaymentProviderFactory <|.. NorthwindFactory
    PaymentProviderFactory <|.. ContosoFactory
    NorthwindFactory ..> NorthwindChargeClient : creates
    NorthwindFactory ..> NorthwindRefundClient : creates
    ContosoFactory ..> ContosoChargeClient : creates
    ContosoFactory ..> ContosoRefundClient : creates
    ChargeClient <|.. NorthwindChargeClient
    ChargeClient <|.. ContosoChargeClient
    RefundClient <|.. NorthwindRefundClient
    RefundClient <|.. ContosoRefundClient
    PaymentService --> PaymentProviderFactory : uses
    PaymentService --> ChargeClient
    PaymentService --> RefundClient
```

يحمل `PaymentService` كائن `PaymentProviderFactory` ويعتمد على واجهات المنتجات الثلاث. ينشئ كل مصنع ملموس منتجات عائلته (حُذفت المتحققات من المخطط توفيرًا للمساحة). ولأن المصنع الملموس لا يستطيع إنشاء إلا منتجاته، يستحيل بناء زوج مختلط عبر المصنع. وإضافة مزوّد تعني مصنعًا ملموسًا جديدًا ومنتجاته؛ ولا شيء يتغير في جانب العميل.

## مثال

تصف واجهات المنتجات ما تحتاجه الخدمة، لا شكل واجهة برمجة التطبيقات لدى أي مزوّد.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface ChargeRequest { orderId: string; amountCents: number; currency: string; cardToken: string }
interface ChargeResult { chargeId: string; status: "captured" | "declined" }
interface RefundResult { refundId: string; status: "pending" | "succeeded" }

interface ChargeClient { capture(req: ChargeRequest): Promise<ChargeResult> }
interface RefundClient { refund(chargeId: string, amountCents: number): Promise<RefundResult> }
interface WebhookVerifier { verify(rawBody: string, signature: string): boolean }

interface PaymentProviderFactory {
  readonly provider: string;
  createChargeClient(): ChargeClient;
  createRefundClient(): RefundClient;
  createWebhookVerifier(): WebhookVerifier;
}
```

عائلة ملموسة واحدة. يمتلك المصنع التهيئة المشتركة، فلا يمكن للمنتجات الثلاثة أن تختلف على العنوان الأساسي أو إصدار واجهة برمجة التطبيقات أو المفاتيح.

```typescript
interface NorthwindConfig { baseUrl: string; apiKey: string; webhookSecret: string }

class NorthwindFactory implements PaymentProviderFactory {
  readonly provider = "northwind";
  constructor(private readonly cfg: NorthwindConfig) {}

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(new URL(path, this.cfg.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.cfg.apiKey}`, "nw-version": "2024-06" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) throw new Error(`northwind ${path} failed: ${res.status}`);
    return (await res.json()) as T;
  }

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        const r = await this.post<{ id: string; state: string }>("/charges", {
          reference: req.orderId, amount: req.amountCents, currency: req.currency, source: req.cardToken,
        });
        return { chargeId: r.id, status: r.state === "succeeded" ? "captured" : "declined" };
      },
    };
  }

  createRefundClient(): RefundClient {
    return {
      refund: async (chargeId, amountCents) => {
        const r = await this.post<{ id: string; state: string }>("/refunds", { charge: chargeId, amount: amountCents });
        return { refundId: r.id, status: r.state === "succeeded" ? "succeeded" : "pending" };
      },
    };
  }

  createWebhookVerifier(): WebhookVerifier {
    const secret = this.cfg.webhookSecret;
    return {
      verify(rawBody, signature) {
        const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
        return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
      },
    };
  }
}
```

عائلة ثانية للاختبارات. تسجّل الاستدعاءات في الذاكرة، ما يجعلها مفيدة بقدر أي مصنع إنتاجي:

```typescript
class FakePaymentsFactory implements PaymentProviderFactory {
  readonly provider = "fake";
  readonly captured: ChargeRequest[] = [];
  readonly refunded: Array<{ chargeId: string; amountCents: number }> = [];

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        this.captured.push(req);
        return { chargeId: `ch_${this.captured.length}`, status: req.cardToken === "tok_declined" ? "declined" : "captured" };
      },
    };
  }
  createRefundClient(): RefundClient {
    return { refund: async (chargeId, amountCents) => { this.refunded.push({ chargeId, amountCents }); return { refundId: "re_1", status: "succeeded" }; } };
  }
  createWebhookVerifier(): WebhookVerifier {
    return { verify: (_body, signature) => signature === "valid" };
  }
}
```

لا يرى العميل إلا المصنع المجرد. يطلب منتجاته مرة واحدة ويحتفظ بها:

```typescript
class PaymentService {
  private readonly charges: ChargeClient;
  private readonly refunds: RefundClient;

  constructor(private readonly payments: PaymentProviderFactory) {
    this.charges = payments.createChargeClient();
    this.refunds = payments.createRefundClient();
  }

  async pay(orderId: string, amountCents: number, cardToken: string): Promise<ChargeResult> {
    return this.charges.capture({ orderId, amountCents, currency: "USD", cardToken });
  }

  async cancel(chargeId: string, amountCents: number): Promise<RefundResult> {
    return this.refunds.refund(chargeId, amountCents);
  }
}

// Composition root: the only place that knows which family is in use.
function paymentsFor(env: Record<string, string | undefined>): PaymentProviderFactory {
  switch (env.PAYMENTS_PROVIDER) {
    case "northwind":
      return new NorthwindFactory({ baseUrl: env.NW_URL!, apiKey: env.NW_KEY!, webhookSecret: env.NW_WEBHOOK_SECRET! });
    case "fake":
      return new FakePaymentsFactory();
    default:
      throw new Error(`Unknown payments provider: ${env.PAYMENTS_PROVIDER}`);
  }
}

const fake = new FakePaymentsFactory();
const service = new PaymentService(fake);
const charge = await service.pay("ord_1042", 2_599, "tok_visa");
await service.cancel(charge.chargeId, 2_599);
console.log(fake.captured.length, fake.refunded); // 1 [ { chargeId: 'ch_1', amountCents: 2599 } ]
```

لاحظ ما يغيب عن `PaymentService`: لا أسماء مزوّدين، ولا عناوين URL، ولا جمل شرطية. جملة `switch` في `paymentsFor` هي المكان الوحيد الذي تتحول فيه التهيئة إلى عائلة، وهي بالضبط المكان الذي ستؤدي فيه حاوية [حقن التبعيات](../حقن-التبعيات/) المهمة نفسها.

## متى تستخدمه

- حين يجب استخدام عدة كائنات معًا وهي تأتي في مجموعات قابلة للتبادل: مشغّلات قواعد البيانات (الاتصال والأمر والمعامل)، ومزوّدو السحابة (التخزين والطابور والأسرار)، وسمات واجهة المستخدم أو منصاتها (الزر والقائمة ومربع الحوار).
- حين تحتاج إلى تبديل المجموعة كلها بناءً على التهيئة أو المستأجر أو المنطقة أو المنصة، ويكون الجمع غير المتطابق خطأً برمجيًا.
- حين تريد عائلة مزيّفة أو في الذاكرة للاختبارات يمكنها أن تحل محل العائلة الحقيقية في سطر واحد.
- حين تنشر مكتبة وتريد أن يوفّر المستخدمون عائلتهم الخاصة من التطبيقات بوصفها [الإضافة](../الإضافة/).
- حين تكون أنواع المنتجات مستقرة بينما تنمو قائمة العائلات.

## متى لا تستخدمه

- حين لا تنشئ إلا نوعًا واحدًا من الكائنات. تكفي [طريقة المصنع](../طريقة-المصنع/) أو دالة عادية أو الحقن عبر المُنشئ.
- حين توجد عائلة واحدة فقط ولا عائلة ثانية واقعية. فالواجهة حينها [العمومية التخمينية](../العمومية-التخمينية/).
- حين لا تعتمد المنتجات فعلًا بعضها على بعض. إذا كان أي عميل تحصيل يعمل مع أي عميل استرداد، فاحقنهما منفصلين واستغنِ عن المصنع المنسِّق.
- حين تتغير مجموعة أنواع المنتجات كثيرًا. فكل نوع جديد يعني طريقة جديدة في الواجهة وتطبيقًا في كل مصنع ملموس.
- حين تكون العائلة ثابتة وقت البناء، ويختار استيراد الوحدة أو اسم مستعار في أداة التجميع التطبيقَ الصحيح أصلًا.
- حين تحتاج إلى تجميع كائن واحد معقد خطوة بخطوة. فذلك هو [الباني](../الباني/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يضمن استخدام منتجات العائلة الواحدة معًا | إضافة نوع منتج جديد تمس الواجهة وكل مصنع ملموس |
| يعتمد العملاء على الواجهات فقط، لا على الأصناف الملموسة | أنواع أكثر: مصنع لكل عائلة إضافة إلى صنف لكل منتج في كل عائلة |
| استبدال عائلة كاملة تغيير من سطر واحد عند جذر التركيب | اللاتوجيه المباشر يخفي أي صنف ملموس يعمل، ما يبطئ تصحيح الأخطاء |
| تهيئة كل عائلة موجودة في مكان واحد | قد تتحول المصانع إلى خليط من طرق إنشاء غير مترابطة |
| عائلات الاختبار تجعل الاختبارات الشبيهة بالتكامل سريعة وحتمية | المنتجات ذات الميزات الخاصة بعائلتها يجب أن تتلاءم مع واجهة القاسم المشترك الأدنى |

التوتر المحوري هو بين إضافة العائلات وإضافة أنواع المنتجات. يجعل المصنع المجرد الأولى رخيصة والثانية مكلفة، وهذه هي الصفقة الصحيحة حين يتكاثر المزوّدون أو المنصات أو البيئات بينما تبقى مجموعة ما تحتاجه من كل منها ثابتة. وإذا وجدت نفسك تضيف طريقة إلى المصنع في كل دورة عمل، فمحور التغيير هو الآخر، والأفضل لك أن تحقن المنتجات منفردة.

## ملاحظات التنفيذ

- **المصانع غالبًا نسخ مفردة.** يكفي عادةً مصنع واحد لكل عائلة، فيُغري ذلك بجعله [المفرد](../المفرد/). والأفضل أن تنشئ نسخة واحدة عند جذر التركيب وتمررها؛ فالمصنع العام يجلب كل مشكلات اختبار الحالة العامة.
- **المصانع القائمة على النموذج الأولي.** بدلًا من صنف فرعي لكل عائلة، يمكن للمصنع أن يحمل [النموذج الأولي](../النموذج-الأولي/) لكل منتج وينسخه عند الطلب. وهذا يستبدل الأصناف بالتهيئة، ويناسب الحالات التي لا تختلف فيها العائلات إلا في البيانات.
- **تجنّب فخ معامل «النوع».** طريقة واحدة `create(kind: string)` مرنة لكنها تهدر أمان الأنواع. وفي TypeScript، إن سلكت هذا الطريق، فاستخدم نوعًا مُخطَّطًا مثل `create<K extends keyof Products>(kind: K): Products[K]` حتى يحصل المستدعون على نوع المنتج الصحيح.
- **الدوال مقبولة تمامًا.** يمكن أن يكون المصنع كائنًا حرفيًا بسيطًا من دوال الإنشاء. ويفحصه نظام الأنواع البنيوي في TypeScript مقابل الواجهة كما يفحص الصنف تمامًا.
- **قرّر سياسة المشاركة.** هل ينبغي أن تعيد `createChargeClient()` عميلًا جديدًا في كل مرة أم عميلًا مشتركًا؟ كلاهما مقبول؛ وثّق اختيارك، لأن العملاء الذين يحملون اتصالات أو مجمّعات يهمهم ذلك.
- **اختبر كل عائلة مقابل عقد واحد.** اكتب مجموعة اختبارات واحدة تأخذ `PaymentProviderFactory` وشغّلها على كل مصنع ملموس، بما فيها المزيّف. فهذا يُبقي المزيّف صادقًا.
- **العلاقة مع الجسر.** كثيرًا ما ينشئ المصنع المجرد [الجسر](../الجسر/) ويهيّئه: يختار المصنع جانب التطبيق ويسلّمه إلى التجريد.

## استخدامات معروفة

- ينشئ `DbProviderFactory` في ADO.NET كائنات `DbConnection` و`DbCommand` و`DbParameter` متطابقة لمزوّد قاعدة بيانات معيّن.
- أنشأ `Toolkit` في Java AWT تاريخيًا الكائنات النظيرة الخاصة بالمنصة خلف كل عنصر واجهة.
- تختار واجهات XML في Java، مثل `javax.xml.parsers.DocumentBuilderFactory`، تطبيقًا وقت التشغيل وتنتج محللات تنتمي إليه.
- يستشهد كتاب Design Patterns بأصناف «Kit» في مجموعة أدوات InterViews وتجريدات نظام النوافذ في ET++ أمثلةً محفّزة لعائلات المظهر والإحساس.

## أنماط ذات صلة

- [طريقة المصنع](../طريقة-المصنع/): تنشئ منتجًا واحدًا عبر الأصناف الفرعية؛ والمصنع المجرد كثيرًا ما يكون حزمة من طرق المصنع.
- [الباني](../الباني/): يجمّع كائنًا معقدًا واحدًا خطوة بخطوة؛ أما المصنع المجرد فيعيد منتجات جاهزة من عائلة فورًا.
- [النموذج الأولي](../النموذج-الأولي/): طريقة بديلة لتطبيق المصنع، بنسخ نسخ مهيّأة بدلًا من الاشتقاق.
- [المفرد](../المفرد/): كثيرًا ما تُحتاج المصانع الملموسة مرة واحدة، لكن تمرير نسخة واحدة أفضل من متغير عام.
- [الجسر](../الجسر/): يمكن للمصنع المجرد أن ينشئ جانب التطبيق في الجسر ويهيّئه.
- [حقن التبعيات](../حقن-التبعيات/): الطريقة المعتادة التي يتلقى بها العميل مصنعه؛ ويمكن للحاوية أن تؤدي دور المصنع بنفسها.
- [الإضافة](../الإضافة/): المصنع المجرد نقطة امتداد طبيعية لعائلات الأطراف الثالثة.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): المبدأ الذي يطبّقه النمط على إنشاء الكائنات.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للمصنع المجرد في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يقارن فصل المصانع بين طريقة المصنع والمصنع المجرد.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Encapsulate Classes with Factory».
- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، 2004. <https://martinfowler.com/articles/injection.html>
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. يتناول المصانع بوصفها أداة لعكس التبعية.
- Microsoft، «DbProviderFactory Class»، توثيق واجهة برمجة تطبيقات .NET. <https://learn.microsoft.com/en-us/dotnet/api/system.data.common.dbproviderfactory>
- Refactoring.Guru، «Abstract Factory». <https://refactoring.guru/design-patterns/abstract-factory>
- ويكيبيديا، «Abstract factory pattern». <https://en.wikipedia.org/wiki/Abstract_factory_pattern>
