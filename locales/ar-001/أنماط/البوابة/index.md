---
title: البوابة
slug: البوابة
category: enterprise-application
kind: pattern
summary: غلّف الوصول إلى نظام أو مورد خارجي في كائن تتحدث واجهته لغة تطبيقك، حتى لا تلمس بقية الشيفرة الواجهة البرمجية الأجنبية أبدًا.
aliases:
  - البوابة
  - Gateway
tags:
  - poeaa
  - integration
  - encapsulation
  - testing
related:
  - المحوّل
  - الواجهة
  - طبقة-مكافحة-الفساد
  - بديل-الخدمة
  - الواجهة-المنفصلة
  - بوابة-بيانات-الجدول
  - بوابة-المراسلة
  - بوابة-واجهة-برمجة-التطبيقات
---
# البوابة

## ملخص

البوابة كائن يغلّف الوصول إلى نظام أو مورد خارجي: واجهة برمجية لطرف ثالث، أو خدمة موروثة، أو وسيط رسائل، أو صيغة ملف، أو قاعدة بيانات. تصمم واجهتها حول ما يحتاجه تطبيقك، بأنواع تطبيقك ومفرداته، وتترجم البوابة تلك الاستدعاءات إلى ما يتوقعه النظام الأجنبي. فيُحتوى كل ما هو محرج في العالم الخارجي في مكان واحد، ما يعطيك أيضًا درزًا واحدًا واضحًا للاختبار ولاستبدال النظام الخارجي لاحقًا.

## الغرض

منح التطبيق نقطة اتصال واحدة مصممة لغرضها بمورد خارجي، حتى لا تنتشر الأنواع، والبروتوكولات، والغرائب الأجنبية عبر قاعدة الشيفرة.

## المشكلة

يشحن متجر أثاث إلكتروني عبر ناقل شحن. وواجهة الأسعار البرمجية للناقل نموذجية للخدمات الخارجية. تتوقع الأوزان بالأرطال بخانة عشرية واحدة، والأبعاد بالبوصات، والرموز البريدية مقسومة إلى `zip5` و`zip4`. وتعيد الأسعار سلاسل عشرية بالدولار الأمريكي، وتقديرات التسليم «أيام عمل» نسبةً إلى موعد قطع غير موثّق، والأخطاء استجابات HTTP 200 بحقل `errorCode`. ولمستويات خدمتها رموز مثل `LTL-STD` و`WG-2MAN` (القفاز الأبيض، توصيل بشخصين).

يستدعي أول مطور يدمجها الواجهة البرمجية مباشرة من شيفرة الدفع. وينسخ الثاني تلك الشيفرة إلى شاشة إدارة الطلبات. ويضيف ثالث استدعاءً في تدفق المرتجعات. ويحوّل كلٌّ منهم الغرامات إلى أرطال بشكل مختلف قليلًا؛ أحدهم يقرّب، وآخر يبتر. ويحلّل كلٌّ منهم سلسلة السعر إلى عدد ذي فاصلة عائمة. وحين يُصدر الناقل الإصدار 3 من واجهته البرمجية، بوحدات مترية ومخطط مصادقة جديد، يلمس التغيير أحد عشر ملفًا في أربع وحدات تملكها ثلاثة فرق.

والاختبار أسوأ. فكل اختبار يمارس الدفع إما يستدعي بيئة اختبار الناقل الحقيقية، البطيئة والمعطلة أحيانًا، أو يحاكي `fetch` بـJSON مبني يدويًا ينحرف عما يرسله الناقل فعلًا.

## السياق والقوى المؤثرة

- **الواجهات البرمجية الخارجية مصممة للجميع، لا لك.** تعكس أنواعها، ووحداتها، وتسميتها نموذج المزوّد.
- **المفاهيم الأجنبية تنتشر.** حالما تستخدم وحدة رموز خدمة الناقل، تبدأ وحدات أخرى في تمريرها.
- **تتغير الأنظمة الخارجية وفق جدولها.** ترقيات الإصدارات، والإهمالات، وتبديل المزوّدين حتمية.
- **الاستدعاءات البعيدة بطيئة وغير موثوقة في الاختبارات.** تريد اختبارات سريعة وحتمية لا تعتمد على بيئة اختبار شخص آخر.
- **يحتاج منطق الترجمة موطنًا.** تحويل الوحدات، وربط الأخطاء، والمصادقة شيفرة حقيقية ينبغي أن تُكتب وتُختبر مرة واحدة.
- **التغليف يكلّف شيئًا.** كل طبقة إضافية شيفرة للصيانة، والغلاف المفرط في العمومية يضيف القليل.

## الحل

اكتب كائنًا (أو وحدة دوال) هو الشيفرة الوحيدة المسموح لها بالتحدث إلى المورد الخارجي. عرّف واجهته من وجهة نظر المستدعي أولًا: ماذا يحتاج التطبيق أن يسأل، بمصطلحاته؟ ثم طبّق البوابة لترجمة تلك الطلبات إلى الواجهة البرمجية الأجنبية وترجمة النتائج عائدة.

ينبغي ألا تحتوي البوابة إلا الترجمة. فقرارات العمل (أي ناقل يُختار، وهل ينطبق الشحن المجاني) تنتمي إلى النطاق أو [طبقة الخدمة](../طبقة-الخدمة/). ويقترح مقال فاولر عن النمط في 2021 قسمة البوابة إلى جزأين:

- **البوابة**: الواجهة التي يستدعيها تطبيقك. تحوّل المعاملات إلى التمثيل الأجنبي، وتستدعي الاتصال، وتحوّل النتيجة عائدة. يحمل هذا الجزء المنطق المثير للاهتمام وهو سهل اختبار الوحدة.
- **الاتصال**: غلاف رقيق حول الاستدعاء الفعلي (طلب HTTP، أو استدعاء مكتبة عميل). يفعل أقل ما يمكن، حتى لا يُفقد تقريبًا شيء عند استبداله ببديل في الاختبارات.

حين تُعرَّف الواجهة في النطاق وتُطبَّق في مكان آخر، تصبح البوابة [الواجهة المنفصلة](../الواجهة-المنفصلة/)، ويستطيع [بديل الخدمة](../بديل-الخدمة/) الحلول محلها أثناء الاختبارات أو التطوير المحلي.

البوابة سهلة الخلط بثلاثة أنماط كلاسيكية، والفروق تستحق التوضيح:

- تبسّط [الواجهة](../الواجهة/) نظامًا فرعيًا معقدًا للاستخدام العام، ويكتبها عادةً مزوّد النظام الفرعي. وتكتب البوابة العميل، لاحتياجاته المحددة.
- يحوّل [المحوّل](../المحوّل/) واجهة موجودة إلى واجهة موجودة أخرى. ومع البوابة، أنت تصمم الواجهة الهدف بينما تغلّف المورد الأجنبي. وعمليًا تُستخدم كلمة «محوّل» بتساهل، وتُسمّى بوابات كثيرة محوّلات، لا سيما في [المعمارية السداسية](https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)).
- ينسّق [الوسيط](../الوسيط/) عدة كائنات تعرف عنه. وتغلّف البوابة عادةً موردًا واحدًا، لا يعرف شيئًا عن البوابة.

## البنية

```mermaid
classDiagram
    class ShippingRates {
        <<interface>>
        +quote(shipment) Promise~RateQuote[]~
    }
    class FreightCarrierGateway {
        -connection: CarrierConnection
        +quote(shipment) Promise~RateQuote[]~
    }
    class CarrierConnection {
        <<interface>>
        +postRates(body) Promise~unknown~
    }
    class HttpCarrierConnection
    class StubCarrierConnection
    CheckoutService --> ShippingRates
    ShippingRates <|.. FreightCarrierGateway
    FreightCarrierGateway --> CarrierConnection
    CarrierConnection <|.. HttpCarrierConnection
    CarrierConnection <|.. StubCarrierConnection
```

يعتمد الدفع على `ShippingRates`، واجهة مكتوبة بمصطلحات المتجر: الغرامات، والسنتيمترات، والسنتات الصحيحة، وتواريخ التسليم. ويطبّقها `FreightCarrierGateway` بالترجمة من مصطلحات الناقل وإليها. ويؤدي الاتصال عمل HTTP الخام؛ وفي الاختبارات، يعيد اتصال بديل استجابات مسجّلة فيعمل منطق ترجمة البوابة دون شبكة.

## مثال

```typescript
// The application's own vocabulary
export interface Money { amountCents: number; currency: "USD" }
export interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
export interface Shipment { fromPostalCode: string; toPostalCode: string; parcels: Parcel[]; needsAssembly: boolean }
export interface RateQuote { service: "standard" | "white-glove"; price: Money; estimatedDelivery: Date }

export interface ShippingRates {
  quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]>;
}

export class ShippingUnavailableError extends Error {}

// The connection: as thin as possible
export interface CarrierConnection {
  postRates(body: unknown): Promise<unknown>;
}

export class HttpCarrierConnection implements CarrierConnection {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async postRates(body: unknown): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}/v2/rates`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new ShippingUnavailableError(`Carrier HTTP ${response.status}`);
    return response.json();
  }
}

// The carrier's vocabulary, known only inside this module
interface CarrierRate { serviceCode: string; totalCharge: string; transitDays: number }
interface CarrierRatesResponse { errorCode?: string; errorMessage?: string; rates?: CarrierRate[] }

const SERVICE_CODES: Record<string, RateQuote["service"]> = { "LTL-STD": "standard", "WG-2MAN": "white-glove" };
const GRAMS_PER_POUND = 453.59237;
const CM_PER_INCH = 2.54;

export class FreightCarrierGateway implements ShippingRates {
  constructor(private readonly connection: CarrierConnection) {}

  async quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]> {
    const raw = (await this.connection.postRates({
      origin: splitZip(shipment.fromPostalCode),
      destination: splitZip(shipment.toPostalCode),
      pieces: shipment.parcels.map((p) => ({
        weightLbs: Math.ceil((p.weightGrams / GRAMS_PER_POUND) * 10) / 10, // carrier bills by the tenth, rounded up
        dimsIn: [p.lengthCm, p.widthCm, p.heightCm].map((cm) => Math.ceil(cm / CM_PER_INCH)),
      })),
      accessorials: shipment.needsAssembly ? ["ASSEMBLY"] : [],
    })) as CarrierRatesResponse;

    if (raw.errorCode) throw new ShippingUnavailableError(`${raw.errorCode}: ${raw.errorMessage ?? "unknown"}`);

    return (raw.rates ?? [])
      .filter((rate) => rate.serviceCode in SERVICE_CODES)
      .map((rate) => ({
        service: SERVICE_CODES[rate.serviceCode],
        price: { amountCents: dollarsToCents(rate.totalCharge), currency: "USD" as const },
        estimatedDelivery: addBusinessDays(shipDate, rate.transitDays),
      }));
  }
}

function splitZip(postalCode: string): { zip5: string; zip4?: string } {
  const match = /^(\d{5})(?:-(\d{4}))?$/.exec(postalCode.trim());
  if (!match) throw new RangeError(`Unsupported postal code: ${postalCode}`);
  return { zip5: match[1], zip4: match[2] };
}

function dollarsToCents(amount: string): number {
  const match = /^(\d+)\.(\d{2})$/.exec(amount);
  if (!match) throw new ShippingUnavailableError(`Unexpected price format: ${amount}`);
  return Number(match[1]) * 100 + Number(match[2]); // no floating-point rounding
}

function addBusinessDays(from: Date, days: number): Date {
  const result = new Date(from);
  let remaining = days;
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1);
    const weekday = result.getUTCDay();
    if (weekday !== 0 && weekday !== 6) remaining--;
  }
  return result;
}
```

لا تعتمد شيفرة التطبيق إلا على `ShippingRates`، وتقود الاختبارات ترجمة البوابة عبر اتصال بديل:

```typescript
// Production wiring
const rates: ShippingRates = new FreightCarrierGateway(
  new HttpCarrierConnection("https://api.freight.example.com", process.env.CARRIER_API_KEY ?? ""),
);

export async function cheapestDelivery(shipment: Shipment): Promise<RateQuote | undefined> {
  const quotes = await rates.quote(shipment, new Date());
  return quotes.sort((a, b) => a.price.amountCents - b.price.amountCents)[0];
}

// Test: no network, real translation logic
class StubCarrierConnection implements CarrierConnection {
  lastRequest: unknown;
  constructor(private readonly response: CarrierRatesResponse) {}
  async postRates(body: unknown): Promise<unknown> {
    this.lastRequest = body;
    return this.response;
  }
}

const stub = new StubCarrierConnection({
  rates: [{ serviceCode: "WG-2MAN", totalCharge: "189.40", transitDays: 3 }],
});
const [quote] = await new FreightCarrierGateway(stub).quote(
  { fromPostalCode: "30301", toPostalCode: "94103-1234", parcels: [{ weightGrams: 40_000, lengthCm: 200, widthCm: 90, heightCm: 80 }], needsAssembly: true },
  new Date("2026-03-06T12:00:00Z"), // a Friday
);
console.assert(quote.price.amountCents === 18_940);
console.assert(quote.estimatedDelivery.toISOString().startsWith("2026-03-11")); // skips the weekend
```

حين يشحن الناقل الإصدار 3 بوحدات مترية، لا يتغير إلا `FreightCarrierGateway` واختباراته. وإن أضاف المتجر ناقلًا ثانيًا، يكتب بوابة ثانية تطبّق واجهة `ShippingRates` نفسها، ولا يلاحظ الدفع.

## متى تستخدمه

- حين تستدعي شيفرتك أي نظام خارجي: واجهة برمجية لطرف ثالث، أو خدمة موروثة، أو SDK سحابي، أو صيغة ملف، أو جهاز عتادي.
- حين تستخدم الواجهة البرمجية الخارجية أنواعًا، أو وحدات، أو تسمية، أو أعراف أخطاء تختلف عن أعرافك.
- حين تحتاج عدة أجزاء من قاعدة شيفرتك القدرة الخارجية نفسها.
- حين تريد اختبارات سريعة وموثوقة لا تعتمد على توفر النظام الخارجي.
- حين تتوقع ترقية مزوّدي القدرة الخارجية، أو استبدالهم، أو إضافة غيرهم.

## متى لا تستخدمه

- حين تكون المكتبة الخارجية مشكّلة مسبقًا كنطاقك ومستقرة، مثل مكتبة تواريخ حسنة التصميم أو المكتبة القياسية للغة. فالغلاف يضيف غير مباشرة دون ترجمة.
- حين تُغرى ببناء بوابة عامة محايدة تجاه المزوّدين تغطي كل ميزة لعدة مزوّدين. صمّم لما يحتاجه تطبيقك، لا لكل مزوّد ممكن.
- حين يكون «النظام الخارجي» قاعدة بياناتك الخاصة المُوصل إليها عبر مخطِّط كائنات علائقي يربط مسبقًا بكائنات النطاق. فـ[المستودع](../المستودع/) أو [مُخطِّط البيانات](../مُخطِّط-البيانات/) النمط الأكثر تحديدًا.
- حين تحتاج توجيه الحركة من عملاء كثيرين إلى خدمات كثيرة ومصادقتها وتحديد معدلها عند حافة الشبكة. فتلك [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، مكوّن بنية تحتية باسم مشابه ومهمة مختلفة.
- حين تكون الترجمة بين نموذجين واسعة وعميقة بما يكفي لتحتاج طبقة خاصة من الخدمات والنماذج؛ فالجأ إلى [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/)، المبنية من عدة بوابات ومترجمات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقى الأنواع والغرائب الأجنبية في مكان واحد | طبقة أخرى للكتابة والصيانة |
| يتحدث التطبيق مفرداته في كل مكان | قد تخفي واجهة ضيقة ميزات مزوّد تحتاجها لاحقًا |
| تبديل النظام الخارجي أو ترقيته يلمس وحدة واحدة | قد تنحرف البدائل عن سلوك النظام الحقيقي |
| يجعل الاتصال البديل الاختبارات سريعة وحتمية | تتحول البوابات سيئة النطاق إلى مكبات لمنطق العمل |
| مكان طبيعي للمهل، وإعادات المحاولة، وربط الأخطاء | تنتهي البوابات العامة لعدة مزوّدين مشكّلة بلا أحد منهم |

التوتر المحوري بين العزل والأمانة. كلما ترجمت البوابة النظام الأجنبي إلى مصطلحاتك بشمول أكبر، كانت شيفرتك أفضل حماية من التغيير، وزاد اعتمادك على صحة ترجمتك. والبدائل تجعل هذا أحد: تعطيك البوابة البديلة اختبارات سريعة، لكنها أيضًا تترك اختباراتك تنجح مقابل مزوّد خيالي. وازن ذلك بمجموعة صغيرة من اختبارات العقد أو التكامل تشغّل الاتصال الحقيقي مقابل بيئة اختبار المزوّد، وأبقِ كائن الاتصال رقيقًا حتى يكون الجزء غير المختبَر صغيرًا.

## ملاحظات التنفيذ

- **صمّم الواجهة من جانب المستدعي.** اكتب موضع الاستدعاء الذي تتمنى لو كان لديك، ثم طبّق البوابة لتجعله صحيحًا.
- **أبقِ منطق العمل خارجًا.** ينتمي تحويل الوحدات، وربط الأخطاء، والمصادقة إلى البوابة؛ ولا تنتمي قواعد التسعير واختيار الناقل.
- **ترجم الأخطاء أيضًا.** اربط الإخفاقات الخاصة بالمزوّد بمجموعة صغيرة من استثناءات التطبيق، مثل `ShippingUnavailableError`، حتى يعالجها المستدعون بطريقة واحدة.
- **ضع المرونة عند الحافة.** يتلاءم منطق المهل، و[إعادة المحاولة](../إعادة-المحاولة/)، و[قاطع الدائرة](../قاطع-الدائرة/) طبيعيًا داخل البوابة أو حولها.
- **سمّها للقدرة أو للمزوّد.** `ShippingRates` للواجهة، و`FreightCarrierGateway` للتطبيق، يجعل نقطة الاستبدال واضحة.
- **توجد أشكال متخصصة.** [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) و[بوابة بيانات الصف](../بوابة-بيانات-الصف/) بوابتان إلى جداول قاعدة البيانات وصفوفها؛ و[بوابة المراسلة](../بوابة-المراسلة/) تغلّف نظام مراسلة خلف طرق خاصة بالنطاق.

## استخدامات معروفة

- «محوّلات» المستودعات والتخزين في قواعد شيفرة المعمارية السداسية والنظيفة بوابات باسم آخر.
- يغلّف Active Merchant، مكتبة الدفع في Ruby المستخرجة من Shopify، كل مزوّد دفع في صنف بوابة خلف واجهة فوترة مشتركة.
- يوفر Spring Integration ميزة بوابة مراسلة تكشف نظام مراسلة عبر واجهة Java عادية.

## أنماط ذات صلة

- [المحوّل](../المحوّل/): يحوّل بين واجهتين موجودتين؛ وتعرّف البوابة واجهتها وقد تستخدم محوّلًا بداخلها.
- [الواجهة](../الواجهة/): تبسّط نظامًا فرعيًا للاستخدام العام ويكتبها مزوّده؛ وتكتب البوابة عميلها.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): حد ترجمة أكبر بين السياقات المحدودة، مبني عادةً من بوابات.
- [بديل الخدمة](../بديل-الخدمة/): بديل اختبار أو تطوير للبوابة.
- [الواجهة المنفصلة](../الواجهة-المنفصلة/): تتيح للنطاق امتلاك واجهة البوابة بينما يعيش التطبيق في مكان آخر.
- [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/): بوابة متخصصة لجدول قاعدة بيانات واحد.
- [بوابة المراسلة](../بوابة-المراسلة/): بوابة تخفي نظام مراسلة خلف طرق خاصة بالتطبيق.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول عند حافة الشبكة لعملاء كثيرين؛ أقرب إلى الواجهة منها إلى هذا النمط.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 18، «Base Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Gateway»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/gateway.html>
- Martin Fowler، «Gateway»، martinfowler.com، 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. مصدر المحوّل، والواجهة، والوسيط.
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003، «Messaging Gateway». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. <https://www.domainlanguage.com/ddd/>
- Microsoft، «Anti-corruption Layer pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
