---
title: التغيرات المحمية
slug: التغيرات-المحمية
category: grasp
kind: pattern
summary: اعثر على الأماكن التي يُرجّح فيها التغيير أو عدم الاستقرار وغلّفها بواجهة مستقرة حتى لا يضطرب بقية النظام حين تتغير.
aliases:
  - التغيرات المحمية
  - التغير المحمي
  - Protected Variations
  - Protected Variation
tags:
  - grasp
  - responsibility-assignment
  - information-hiding
  - change-management
related:
  - اللاتوجيه-المباشر
  - تعدد-الأشكال
  - مبدأ-المفتوح-المغلق
  - إخفاء-المعلومات
  - الاقتران-المنخفض
  - المحوّل
  - القارئ-المتسامح
  - لن-تحتاج-إليه
---
# التغيرات المحمية

## ملخص

تخبرك التغيرات المحمية بأن تحدد النقاط في التصميم حيث تتوقع التغير أو عدم الاستقرار، وأن تسند المسؤوليات بحيث تحيط واجهة مستقرة بكلٍّ منها. فالشيفرة في الخارج لا تعتمد إلا على تلك الواجهة، فحين يتغير الشيء في الداخل، يبقى الضرر في الداخل. وهي المبدأ الكامن خلف أغلب أنماط GRASP الأخرى وكثير من أنماط التصميم الكلاسيكية.

## أسماء أخرى

التغير المحمي (Protected Variation) بصيغة المفرد، وهي الصيغة التي استخدمها لارمان في عموده في IEEE Software عام 2001. والفكرة إعادة صياغة لـ[إخفاء المعلومات](https://en.wikipedia.org/wiki/Information_hiding) وقريبة جدًا من [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/).

## الغرض

تصميم الكائنات والأنظمة الفرعية والأنظمة بحيث لا يكون للتغيرات أو عدم الاستقرار في بعض العناصر أثر غير مرغوب على عناصر أخرى. وصيغة لارمان المختصرة: حدد نقاط التغير أو عدم الاستقرار المتوقعة، وأسند المسؤوليات لإنشاء واجهة مستقرة حولها.

## المشكلة

تفرض شركة صناديق اشتراك رسومًا شهرية على العملاء. بدأت بمزوّد دفع واحد، وتُستخدم مكتبة عميل المزوّد مباشرة في مهمة الفوترة، وصفحة الدفع، وأداة الاسترداد في لوحة الدعم، ومعالج webhook الذي يعلّم الفواتير مدفوعة. وأنواع المزوّد (`ChargeObject` و`PaymentIntentStatus`) مخزّنة في أعمدة قاعدة بياناتك وتظهر في أحداث التحليلات لديك.

تتوسع الشركة الآن إلى بلدين أوروبيين حيث لمزوّد مختلف طرق دفع محلية أفضل ورسوم أقل. ويريد فريق المالية أيضًا مزوّدًا احتياطيًا لحين تعطل الأساسي. وكل واحدة من الوحدات الأربع يجب أن تتعلم المزوّد الثاني. وكل مقارنة حالة (`if (charge.status === "succeeded")`) يجب أن تفهم مجموعة ثانية من أسماء الحالات. والأسوأ أن المزوّد الأصلي يضيف حقلًا إلى حمولة webhook ويعيد تسمية قيمة تعداد في إصدار جديد من واجهته، فيبدأ معالج webhook، الذي كان يحلّل الحمولة بصرامة، برفض أحداث صالحة في الإنتاج.

ضرب نوعان مختلفان من التغير الشيفرة نفسها: نوع معروف تقوده الأعمال (أي مزوّد يتولى أي عميل) ونوع خارجي لا يمكن التنبؤ به (تطور حمولة مزوّد). ولم يُعزل أيٌّ منهما، فانتشر الاثنان.

## السياق والقوى المؤثرة

- **بعض التغيير قابل للتنبؤ.** تتحدث الأعمال أصلًا عن إضافة مزوّدين وبلدان. وتلك نقاط تغير تستطيع رؤيتها اليوم.
- **بعض عدم الاستقرار خارجي.** واجهات الأطراف الثالثة، واللوائح، والعتاد، وصيغ ملفات الشركاء تتغير بجدول غيرك.
- **ينتشر التغيير على طول التبعيات.** كل وحدة تعرف تفصيلًا متقلبًا وحدة يجب أن تحرّرها وتختبرها وتنشرها حين يتغير.
- **الحماية ليست مجانية.** تضيف الواجهات والمحوّلات والتهيئة شيفرة وتجعل النظام أصعب في القراءة من الأعلى إلى الأسفل.
- **التخمين مكلف أيضًا.** تغليف كل صنف «تحسبًا لتغيره» ينتج طبقات لا تؤتي ثمارها أبدًا، وهذا ما يحذّر منه [لن تحتاج إليه](../لن-تحتاج-إليه/).
- **يجب اختيار الواجهات المستقرة جيدًا.** الواجهة التي تعكس غرائب مزوّد واحد لا تحمي شيئًا؛ وسيكسرها المزوّد الثاني.

## الحل

اعثر على نقاط التغير وغلّف كلًّا منها بواجهة مستقرة تملكها الشيفرة التي تعتمد عليها. ثم تأكد أن كل ما في الخارج لا يتحدث إلا إلى تلك الواجهة. ويميّز لارمان نوعين من النقاط:

- **نقاط التغير**: تغير موجود في النظام الحالي أو متطلباته، مثل مزوّدي دفع متعددين أو قواعد ضرائب لكل بلد.
- **نقاط التطور**: نقاط تغير تخمينية قد تنشأ في المستقبل لكنها ليست في متطلبات اليوم.

احمِ نقاط التغير روتينيًا. ولا تحمِ نقاط التطور إلا حين تكون كلفة إضافة الحماية لاحقًا عالية واحتمال التغيير حقيقيًا. وهذا الحكم قلب النمط.

التغيرات المحمية هدف، وآليات كثيرة تبلغه. يسرد لارمان عدة آليات، تقابل أدوات مألوفة:

- **الواجهات مع [تعدد الأشكال](../تعدد-الأشكال/)**: يعتمد المستدعون على تجريد، ويطبّقه كل متغير. وكثيرًا ما تُجمع مع [اللاتوجيه المباشر](../اللاتوجيه-المباشر/) عبر [المحوّل](../المحوّل/).
- **التصميم المدفوع بالبيانات**: يُقرأ السلوك المتغير من التهيئة، أو الجداول، أو القواعد بدلًا من كتابته في الشيفرة، فتغيّر البيانات بدلًا من نشر الشيفرة.
- **البحث عن الخدمات**: يجد العملاء التطبيقات عبر سجل، أو خدمة تسمية، أو حاوية [حقن التبعيات](../حقن-التبعيات/) بدلًا من بنائها.
- **التصاميم المدفوعة بالمفسّرات والانعكاسية**: تتيح محركات القواعد والربط المدفوع بالبيانات الوصفية تغيير السلوك دون تغيير الشيفرة.
- **الوصول الموحد وقابلية الاستبدال**: يضمن [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/) أن أي تطبيق خلف الواجهة يستطيع أن يحل محل أي آخر.
- **إخفاء البنية**: يمنع [قانون ديميتر](../قانون-ديميتر/) العملاء من التنقل عبر رسوم كائنات قد يتغير شكلها.
- **البروتوكولات القياسية والقراءة المتسامحة**: صيغة نقل مستقرة، و[القارئ المتسامح](../القارئ-المتسامح/) يتجاهل الحقول التي لا يحتاجها، يحميانك من التغييرات في البيانات الخارجية.

الفرق عن اللاتوجيه المباشر هو الغاية مقابل الآلية. يقول اللاتوجيه المباشر «ضع شيئًا بينهما»؛ وتقول التغيرات المحمية «امنع هذا التغيير بعينه من الانتشار»، والوسيط طريقة واحدة فقط لفعل ذلك. والفرق عن [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/) يتعلق غالبًا بالنطاق: مبدأ برتراند ماير يخص أن تكون الوحدات مغلقة للتعديل ومفتوحة للتوسيع، ويحاجّ لارمان بأنه في جوهره التغيرات المحمية مطبّقة على الوحدات. والفرق عن [إخفاء المعلومات](../إخفاء-المعلومات/) يتعلق غالبًا بالمفردات: طلبت ورقة ديفيد بارناس عام 1972 من المصممين إخفاء «قرارات التصميم المرجح تغيرها» خلف واجهات الوحدات، وهي التعليمة نفسها.

## البنية

```mermaid
classDiagram
    class BillingJob
    class RefundTool
    class PaymentRouter {
        +gatewayFor(customer) PaymentGateway
    }
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
        +refund(chargeRef, amount) Promise~ChargeResult~
    }
    class ProviderAGateway
    class ProviderBGateway
    class RoutingRules {
        country to provider table
    }
    BillingJob --> PaymentRouter
    RefundTool --> PaymentRouter
    PaymentRouter --> RoutingRules : reads
    PaymentRouter --> PaymentGateway : returns
    PaymentGateway <|.. ProviderAGateway
    PaymentGateway <|.. ProviderBGateway
```

نقطة التغير هي «أي مزوّد دفع، وبأي واجهة برمجية». والواجهة المستقرة `PaymentGateway`، معبّرًا عنها بمصطلحات الشركة نفسها (`ChargeResult` بالحالات `succeeded` و`declined` و`pending`). وتترجم محوّلات المزوّدين من واجهة كل مزوّد وإليها. ويختار `PaymentRouter` بوابة من البيانات (`RoutingRules`)، فتكون إضافة بلد تغيير تهيئة. ولا تعتمد مهمة الفوترة وأداة الاسترداد إلا على الموجِّه والواجهة.

## مثال

تستخدم الواجهة المستقرة مفردات الشركة، لا مفردات مزوّد أبدًا:

```typescript
type Currency = "USD" | "EUR" | "GBP";
type ChargeStatus = "succeeded" | "declined" | "pending";

interface ChargeRequest {
  idempotencyKey: string;
  customerRef: string;
  amountMinor: number; // cents, pence
  currency: Currency;
}

interface ChargeResult {
  status: ChargeStatus;
  providerRef: string;
  declineReason?: string;
}

interface PaymentGateway {
  readonly provider: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
  refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult>;
}
```

كل محوّل هو الشيفرة الوحيدة التي تعرف مزوّدها. وهنا تعيش ترجمة الحالات والأخطاء، وهنا يُمتص تغيير إصدار واجهة المزوّد:

```typescript
class ProviderAGateway implements PaymentGateway {
  readonly provider = "provider-a";
  constructor(private readonly baseUrl: string, private readonly secret: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const body = await this.post("/v3/charges", {
      amount: req.amountMinor, currency: req.currency.toLowerCase(), customer: req.customerRef,
    }, req.idempotencyKey);
    return { status: this.mapStatus(body.status), providerRef: String(body.id), declineReason: body.failure_code ?? undefined };
  }

  async refund(providerRef: string, amountMinor: number): Promise<ChargeResult> {
    const body = await this.post("/v3/refunds", { charge: providerRef, amount: amountMinor }, `refund-${providerRef}-${amountMinor}`);
    return { status: this.mapStatus(body.status), providerRef: String(body.id) };
  }

  // Unknown statuses map to "pending" so a new provider value cannot crash callers.
  private mapStatus(raw: unknown): ChargeStatus {
    switch (raw) {
      case "succeeded": return "succeeded";
      case "failed": case "canceled": return "declined";
      default: return "pending";
    }
  }

  private async post(path: string, payload: object, idempotencyKey: string): Promise<Record<string, any>> {
    const res = await fetch(new URL(path, this.baseUrl), {
      method: "POST",
      headers: { authorization: `Bearer ${this.secret}`, "content-type": "application/json", "idempotency-key": idempotencyKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500) throw new Error(`provider-a unavailable: ${res.status}`);
    return (await res.json()) as Record<string, any>;
  }
}

class ProviderBGateway implements PaymentGateway {
  readonly provider = "provider-b";
  constructor(private readonly client: { authorize(p: object): Promise<{ pspReference: string; resultCode: string; refusalReason?: string }>;
                                         refund(p: object): Promise<{ pspReference: string; status: string }> }) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const r = await this.client.authorize({
      reference: req.idempotencyKey, shopperReference: req.customerRef,
      amount: { value: req.amountMinor, currency: req.currency },
    });
    const status: ChargeStatus = r.resultCode === "Authorised" ? "succeeded" : r.resultCode === "Refused" ? "declined" : "pending";
    return { status, providerRef: r.pspReference, declineReason: r.refusalReason };
  }

  async refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult> {
    const r = await this.client.refund({ originalReference: providerRef, amount: { value: amountMinor, currency } });
    return { status: r.status === "received" ? "pending" : "declined", providerRef: r.pspReference };
  }
}
```

أي مزوّد يخدم أي عميل تغير تخطط له الأعمال أصلًا، فيعيش في البيانات:

```typescript
interface Customer { id: string; country: string; paymentRef: string }

type RoutingRules = { byCountry: Record<string, string>; defaultProvider: string };

class PaymentRouter {
  readonly #gateways: ReadonlyMap<string, PaymentGateway>;

  constructor(gateways: readonly PaymentGateway[], private readonly rules: RoutingRules) {
    this.#gateways = new Map(gateways.map((g) => [g.provider, g]));
  }

  gatewayFor(customer: Customer): PaymentGateway {
    const name = this.rules.byCountry[customer.country] ?? this.rules.defaultProvider;
    const gateway = this.#gateways.get(name);
    if (!gateway) throw new Error(`No gateway registered for provider "${name}"`);
    return gateway;
  }
}
```

صارت مهمة الفوترة محصّنة ضد نوعي التغيير. ولا تذكر مزوّدًا أبدًا:

```typescript
async function chargeMonthly(router: PaymentRouter, customer: Customer, amountMinor: number, period: string) {
  const gateway = router.gatewayFor(customer);
  const result = await gateway.charge({
    idempotencyKey: `sub-${customer.id}-${period}`,
    customerRef: customer.paymentRef,
    amountMinor,
    currency: customer.country === "GB" ? "GBP" : customer.country === "US" ? "USD" : "EUR",
  });
  if (result.status === "declined") console.warn(`Charge declined for ${customer.id}: ${result.declineReason}`);
  return result;
}

const rules: RoutingRules = { byCountry: { DE: "provider-b", NL: "provider-b" }, defaultProvider: "provider-a" };
```

مع تحميل `rules` من التهيئة وتسجيل البوابتين، تكون إضافة فرنسا إلى المزوّد الثاني تغييرًا من سطر واحد في `rules`، ويكون تغيير إصدار الواجهة لدى أي مزوّد تحريرًا لمحوّل واحد. والقيمة الافتراضية في `mapStatus` وقراءات الحقول الانتقائية قراءة متسامحة مصغّرة: لا يستطيع حقل أو حالة جديدة من مزوّد كسر مهمة الفوترة.

## متى تستخدمه

- حين تستطيع تسمية التغير اليوم: مورّدون متعددون، أو بلدان متعددة، أو صيغ ملفات متعددة، أو قواعد تسعير متعددة، أو أجهزة عتاد متعددة.
- حين تكون تبعية خارج سيطرتك ومعروفة بالتغير: واجهة طرف ثالث، أو تغذية بيانات شريك، أو لائحة، أو خدمة نظام تشغيل.
- حين يكون مكوّن غير مستقر داخل نظامك، مثل وحدة تُعاد كتابتها أو خدمة فريق ما زال عقدها يستقر.
- حين يكون تغيير تفصيل لاحقًا مكلفًا: واجهات برمجية منشورة، أو صيغ بيانات مخزّنة، أو عقود مع فرق أخرى، أو عملاء هواتف لا تستطيع إجبارهم على الترقية.
- حين تحتاج إلى درز لاختبار شيفرة تعتمد على شيء بطيء، أو مكلف، أو غير حتمي.

## متى لا تستخدمه

- حين يكون «التغير» متخيلًا. فتغليف تبعية لم تتغير قط ولا يخطط أحد لاستبدالها [العمومية التخمينية](../العمومية-التخمينية/). انتظر الدليل، كما يقترح [لن تحتاج إليه](../لن-تحتاج-إليه/).
- حين تكون إضافة الحماية لاحقًا رخيصة. إن كانت التبعية مستخدمة في وحدة واحدة تملكها، فيمكنك إدخال واجهة يوم يصل متغير ثانٍ.
- حين تكون الواجهة التي ستكتبها مجرد نسخة من واجهة تطبيق واحد. فذلك لا يحمي شيئًا؛ صمّم الواجهة من حاجات مستدعيها أو تخطّها.
- حين يكون التغير جوهر المجال وينبغي أن يكون مرئيًا. فإخفاء متغيرات قاعدة أعمال خلف التهيئة قد يجعل مراجعة القواعد أو اختبارها شيفرةً مستحيلًا.
- حين يهم الأداء أو البساطة أكثر من المرونة في برنامج صغير قصير العمر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقى التغييرات عند نقطة تغير محلية؛ ووحدات أقل للتحرير وإعادة النشر | واجهات ومحوّلات وتهيئة إضافية للكتابة والصيانة |
| يمكن إضافة متغيرات جديدة (مزوّدين، وبلدان، وصيغ) بتغيير ضئيل أو معدوم في العملاء | التخمينات الخاطئة عما سيتغير تنتج تجريدات لا تلائم التغيير الحقيقي |
| يُمتص عدم الاستقرار الخارجي (إصدارات الواجهات، وتغييرات الحمولات) في مكان واحد | واجهات القاسم المشترك الأدنى قد تخفي ميزات مفيدة لتطبيقات منفردة |
| دروز واضحة للاختبار والاستبدال | ينقل التغير المدفوع بالبيانات المنطق إلى تهيئة أصعب في الاختبار والمراجعة |
| يشجع على تصميم الواجهات من وجهة نظر المستدعي | يجب أن يتبع القرّاء الواجهات والتوصيل لإيجاد الشيفرة التي تعمل |

التوتر المحوري بين البصيرة والتخمين. الحماية رخيصة وقيّمة عند نقاط التغير التي تستطيع تسميتها، ومكلفة وكثيرًا ما تُهدر عند نقاط التطور التي لا تفعل إلا تخمينها. ونصيحة لارمان حكم كلفة وفائدة، لا رد فعل تلقائي: احمِ ما تعرف أنه سيتغير، وللبقية، أبقِ الشيفرة نظيفة بما يكفي ليكون إضافة الحماية لاحقًا إعادة هيكلة، لا إعادة كتابة. يميل المصممون المبتدئون إلى عدم حماية شيء؛ ويحمي المصممون الخبراء أحيانًا كل شيء. والمهارة هي الاختيار.

## ملاحظات التنفيذ

- **اكتب الواجهة من جهة المستدعي.** اسرد ما تحتاجه الفوترة (فرض رسوم، واسترداد، وحالة تفهمها)، ثم اجعل المزوّدين يلائمونها. فالواجهات المشتقة من حزمة تطوير مزوّد واحد تسرّب ذلك المزوّد إلى كل شيء.
- **اربط التعدادات الخارجية بتعداداتك.** ينبغي ألا يُسقط مزوّد يضيف قيمة حالة شيفرتك أبدًا. اجعل القيم المجهولة تؤول إلى حالة آمنة افتراضيًا، وسجّلها، ونبّه.
- **اقرأ البيانات الخارجية بتسامح.** انتقِ الحقول التي تحتاجها، وتجاهل البقية، وتجنّب التحقق الصارم من المخطط على حمولات لا تتحكم فيها. هذا [القارئ المتسامح](../القارئ-المتسامح/)، وهو التغيرات المحمية على مستوى البيانات.
- **أبقِ معرّفات المزوّد خارج التخزين المشترك.** خزّن قيم حالتك ومرجعًا للمزوّد، لا كائنات المزوّد الخام، وإلا فسيضطر ترحيل إلى إعادة كتابة التاريخ.
- **فضّل البيانات للتغير الذي تملكه الأعمال.** جداول التوجيه، ومفاتيح الميزات، وجداول الأسعار تتيح للعمليات تغيير السلوك دون نشر. وتحقق من تلك البيانات وقت التحميل.
- **اختبر كل تطبيق مقابل العقد نفسه.** مجموعة اختبارات مشتركة تُشغَّل على كل بوابة تلتقط المحوّلات التي ترضي مدقق الأنواع لا السلوك.
- **أعد النظر في نقاط التطور.** الحماية المضافة لتغيير لم يأتِ قط مرشحة لـ[تضمين صنف](../تضمين-صنف/) أو الإزالة.

## استخدامات معروفة

- تحمي نماذج مشغّلات الأجهزة في أنظمة التشغيل التطبيقات من تنوع العتاد خلف استدعاءات نظام مستقرة.
- تحمي [Java Database Connectivity](https://en.wikipedia.org/wiki/Java_Database_Connectivity) (JDBC) و[Open Database Connectivity](https://en.wikipedia.org/wiki/Open_Database_Connectivity) (ODBC) التطبيقات من الفروق بين منتجات قواعد البيانات.
- تكتشف آلية Service Provider Interface في Java (`java.util.ServiceLoader`) التطبيقات وقت التشغيل، وهي شكل من الحماية بالبحث عن الخدمات.
- يحمي HTTP والبروتوكولات القياسية الأخرى العملاء والخوادم من تطبيقات بعضهم؛ ويشير لارمان إلى مثل هذه المعايير آليات حماية.
- تطبّق المنافذ والمحوّلات في المعمارية السداسية، كما وصفها أليستر كوكبرن، النمط على مقياس تطبيق كامل.

## أنماط ذات صلة

- [اللاتوجيه المباشر](../اللاتوجيه-المباشر/): الآلية الأكثر شيوعًا للتغيرات المحمية؛ يمتص الوسيط التغيير.
- [تعدد الأشكال](../تعدد-الأشكال/): نمط GRASP الذي يتيح للمتغيرات الجلوس خلف واجهة واحدة.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): الفكرة نفسها تقريبًا مصاغة للوحدات؛ ويعاملها لارمان حالة خاصة من التغيرات المحمية.
- [إخفاء المعلومات](../إخفاء-المعلومات/): صياغة بارناس الأصلية لإخفاء القرارات المرجح تغيرها خلف الواجهات.
- [الاقتران المنخفض](../الاقتران-المنخفض/): الخاصية البنيوية التي تمنع التغيير من الانتشار.
- [المحوّل](../المحوّل/): الطريقة المعتادة لملاءمة واجهة خارجية مع واجهتك المستقرة.
- [القارئ المتسامح](../القارئ-المتسامح/): الحماية من التغير في صيغ البيانات الخارجية.
- [لن تحتاج إليه](../لن-تحتاج-إليه/): الثقل المضاد الذي يمنعك من حماية نقاط تطور لا تتطور أبدًا.

## المراجع وقراءات إضافية

- Craig Larman، *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*، الطبعة الثالثة، Prentice Hall، 2004. يقدّم فصل «GRASP: More Objects with Responsibilities» التغيرات المحمية وآلياتها.
- Craig Larman، «Protected Variation: The Importance of Being Closed»، *IEEE Software*، المجلد 18، العدد 3، 2001.
- Alistair Cockburn، «Prioritizing Forces in Software Design»، في John Vlissides وJames Coplien وNorman Kerth (محررون)، *Pattern Languages of Program Design 2*، Addison-Wesley، 1996. النشر الأسبق للتغير المحمي نمطًا مسمّى، الذي ينسب إليه لارمان الفضل.
- David L. Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، المجلد 15، العدد 12، 1972. <https://doi.org/10.1145/361598.361623>
- Bertrand Meyer، *Object-Oriented Software Construction*، Prentice Hall، 1988. أصل مبدأ المفتوح المغلق.
- Alistair Cockburn، «Hexagonal Architecture». <https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler، «TolerantReader»، 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- ويكيبيديا، «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
