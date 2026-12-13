---
title: بديل الخدمة
slug: بديل-الخدمة
category: enterprise-application
kind: pattern
summary: استبدل خدمة خارجية مزعجة ببديل بسيط داخل العملية خلف الواجهة نفسها، حتى يعمل التطوير والاختبارات بسرعة، وبكلفة رخيصة، وبشكل متوقع.
aliases:
  - بديل الخدمة
  - الخدمة الوهمية
  - الخدمة المزيّفة
  - Service Stub
  - Mock Service
  - Fake Service
tags:
  - testing
  - integration
  - external-services
  - test-doubles
related:
  - البوابة
  - الواجهة-المنفصلة
  - الإضافة
  - بديل-الاختبار
  - الكائن-المزيّف
  - الكائن-الوهمي
  - محاكاة-الخدمات
  - العقود-الموجهة-من-المستهلك
---
# بديل الخدمة

## ملخص

بديل الخدمة تطبيق محلي صغير لخدمة خارجية يستطيع تطبيقك استخدامه بدلًا من الشيء الحقيقي أثناء التطوير والاختبار. يتحدث التطبيق إلى الخدمة عبر [البوابة](../البوابة/) معرّفة واجهةً، ويقرر مفتاح تهيئة هل تدعم تلك الواجهة العميل البعيد الحقيقي أم البديل. ويجيب البديل سريعًا، وبشكل حتمي، ومجانًا، فتكفّ عن الانتظار (والدفع) لنظام لا تتحكم فيه.

## أسماء أخرى

الخدمة الوهمية، والخدمة المزيّفة. وبمفردات *xUnit Test Patterns* لـGerard Meszaros، يكون بديل الخدمة عادةً إما [بديل اختبار ثابت](https://en.wikipedia.org/wiki/Test_stub) (إجابات معلّبة) أو كائنًا مزيّفًا (تطبيقًا عاملًا لكن مبسطًا)، بحسب كم المنطق الذي يحمله.

## الغرض

إزالة التبعية على خدمة خارجية بطيئة، أو غير موثوقة، أو مكلفة، أو لم تُبنَ بعد من التطوير اليومي والاختبارات المؤتمتة، مع إبقاء شيفرة التطبيق مطابقة لما يعمل في الإنتاج.

## المشكلة

يحسب نظام طلباتك ضريبة المبيعات باستدعاء مزوّد ضرائب من طرف ثالث. المزوّد دقيق ويعالج آلاف الولايات القضائية، ولهذا بالضبط اشتريته. وهو أيضًا مزعج للعمل معه يوميًا:

- يستغرق كل استدعاء من 300 إلى 800 جزء من الثانية، وبيئة الاختبار أبطأ.
- تتعطل بيئة الاختبار للصيانة كل بضعة أسابيع، عادةً أثناء مراجعة سباق العمل.
- كل استدعاء في الإنتاج مدفوع، ولبيئة الاختبار حصة شهرية يستنفدها خط التكامل المستمر لديك بحلول الأسبوع الثاني.
- تعتمد الإجابات على جداول أسعار يحدّثها المزوّد دون إخبارك، فالاختبار الذي أكّد `8.875%` الشهر الماضي يخفق الآن.
- يحتاج المطورون الجدد اعتمادات، وملف تعريف VPN، وعنوان IP في القائمة المسموحة قبل أن يستطيعوا تشغيل تدفق الدفع على حواسيبهم.

فيبدأ الفريق في الالتفاف. تُعلَّم بعض الاختبارات «تخطَّ في التكامل المستمر». ويعلّق بعض المطورين استدعاء الضريبة محليًا. وتضرب بضعة اختبارات بيئة الاختبار وتخفق عشوائيًا، ما يعلّم الجميع تجاهل البناءات الحمراء. وتحصل شيفرة الدفع، الجزء الذي تملكه فعلًا وتحتاج اختباره بشمول، على أقل تغطية لأنها تجلس فوق الجزء الذي لا تستطيع التحكم فيه.

ما تريده إبقاء التكامل الحقيقي للإنتاج ولمجموعة صغيرة من اختبارات التكامل المتعمدة، واستخدام شيء ممل ومحلي في كل مكان آخر.

## السياق والقوى المؤثرة

- **الخدمات الخارجية خارج سيطرتك.** يتغير زمن استجابتها، وتوفرها، وحصصها، وبياناتها وفق جدول شخص آخر.
- **التغذية الراجعة السريعة مهمة.** تحتاج اختبارات الوحدة والمكونات أن تعمل في ثوانٍ، ما يستبعد الاستدعاءات الشبكية إلى طرف ثالث.
- **الحتمية مهمة.** الاختبار الذي يعتمد على جدول أسعار حي لمورّد لا يستطيع تأكيد قيمة دقيقة طويلًا.
- **الأمانة مهمة أيضًا.** كلما بسّط البديل أكثر، أمكنه الانحراف أكثر عما تفعله الخدمة الحقيقية، وتختبئ الأخطاء في تلك الفجوة.
- **ينبغي ألا تعرف شيفرة التطبيق.** رش فحوص `if (isTest)` عبر منطق العمل أسوأ من المشكلة الأصلية.
- **أحيانًا لا توجد الخدمة الحقيقية بعد.** يبني فريقان بالتوازي، ويحتاج أحدهما شيئًا يستدعيه قبل أن يشحن الآخر.

## الحل

ضع الخدمة الخارجية خلف [البوابة](../البوابة/) نوعها واجهة، معرّفة في الحزمة التي تستخدمها ([الواجهة المنفصلة](../الواجهة-المنفصلة/)). واكتب تطبيقين: العميل الحقيقي الذي يتحدث إلى المزوّد، وبديل خدمة يجيب محليًا. واختر بينهما في مكان واحد، عند البدء، باستخدام التهيئة أو آلية [الإضافة](../الإضافة/)، حتى لا تتفرع أي شيفرة عمل أبدًا على أيهما حصلت.

أبقِ البديل بسيطًا بقدر ما تسمح الاختبارات. ونصيحة Martin Fowler في *Patterns of Enterprise Application Architecture* (PoEAA) أن البديل ينبغي عادةً أن يكون بضعة أسطر فقط: معدل ضريبة ثابت في كل مكان كثيرًا ما يكفي. وحين تحتاج الاختبارات سلوكًا بعينه (عميل معفى من الضريبة، أو ولاية قضائية محددة، أو خطأ مزوّد)، أضف أصغر خطاف يتيح لاختبار إعداد ذلك، مثل طريقة لتسجيل إعفاء أو لجعل الاستدعاء التالي يخفق.

المشاركون:

- **واجهة الخدمة**: عقد البوابة الذي يعتمد عليه التطبيق، معبّرًا عنه بمصطلحات نطاقك لا المورّد.
- **البوابة الحقيقية**: تطبيق الإنتاج الذي يستدعي الخدمة الخارجية ويترجم استجاباتها.
- **بديل الخدمة**: تطبيق داخل العملية يعيد نتائج متوقعة، بخطافات اختيارية للاختبارات.
- **جذر التركيب**: المكان الوحيد الذي يقرر أي تطبيق يُوصل.
- **العملاء**: خدمات التطبيق التي تستخدم الواجهة ولا تعرف أبدًا أي تطبيق لديها.

## البنية

```mermaid
classDiagram
    class TaxService {
        <<interface>>
        +quote(request) Promise~TaxQuote~
    }
    class HttpTaxService {
        -baseUrl
        -apiKey
        +quote(request) Promise~TaxQuote~
    }
    class StubTaxService {
        -flatRate
        -exemptCustomers
        +quote(request) Promise~TaxQuote~
        +exempt(customerId)
        +failNextCall(error)
    }
    class CheckoutService {
        +priceOrder(order)
    }
    class Container {
        +createTaxService(config) TaxService
    }
    TaxService <|.. HttpTaxService
    TaxService <|.. StubTaxService
    CheckoutService --> TaxService
    Container ..> HttpTaxService : production
    Container ..> StubTaxService : dev and test
```

لا يعتمد `CheckoutService` إلا على `TaxService`. وتقرأ الحاوية التهيئة مرة واحدة وتعيد إما عميل HTTP أو البديل. وطرق البديل الإضافية (`exempt`، و`failNextCall`) لا توجد إلا على الصنف الملموس، فتستطيع الاختبارات التي تمسك `StubTaxService` استخدامها بينما لا تستطيع شيفرة الإنتاج حتى رؤيتها.

## مثال

بوابة ضرائب لنظام طلبات. تعيش الواجهة بجانب شيفرة الدفع؛ ويطبّقها عميل HTTP والبديل كلاهما.

```typescript
// tax-service.ts: the gateway contract, in domain terms
export interface TaxLine {
  sku: string;
  amountCents: number;
  taxCode: string; // e.g. "GENERAL", "FOOD", "DIGITAL"
}

export interface TaxRequest {
  customerId: string;
  shipTo: { country: string; region: string; postalCode: string };
  lines: TaxLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: { sku: string; taxCents: number; rate: number }[];
}

export class TaxServiceUnavailable extends Error {}

export interface TaxService {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

تترجم البوابة الحقيقية من واجهة المورّد البرمجية وإليها:

```typescript
// http-tax-service.ts
import { TaxQuote, TaxRequest, TaxService, TaxServiceUnavailable } from "./tax-service.js";

interface VendorResponse {
  total_tax: string;
  lines: { item_code: string; tax: string; rate: string }[];
}

export class HttpTaxService implements TaxService {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly timeoutMs = 2_000,
  ) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const res = await fetch(`${this.baseUrl}/v2/transactions/quote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_code: request.customerId,
        ship_to: request.shipTo,
        lines: request.lines.map((l) => ({
          item_code: l.sku,
          amount: (l.amountCents / 100).toFixed(2),
          tax_code: l.taxCode,
        })),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    }).catch((err: unknown) => {
      throw new TaxServiceUnavailable(`tax provider unreachable: ${String(err)}`);
    });

    if (!res.ok) throw new TaxServiceUnavailable(`tax provider returned ${res.status}`);
    const body = (await res.json()) as VendorResponse;
    return {
      totalTaxCents: Math.round(Number(body.total_tax) * 100),
      lines: body.lines.map((l) => ({
        sku: l.item_code,
        taxCents: Math.round(Number(l.tax) * 100),
        rate: Number(l.rate),
      })),
    };
  }
}
```

البديل صغير عمدًا: معدل ثابت، مع خطافين تحتاجهما الاختبارات فعلًا.

```typescript
// stub-tax-service.ts
import { TaxQuote, TaxRequest, TaxService } from "./tax-service.js";

export class StubTaxService implements TaxService {
  private readonly exemptCustomers = new Set<string>();
  private pendingFailure: Error | undefined;

  constructor(private readonly flatRate = 0.1) {}

  exempt(customerId: string): void {
    this.exemptCustomers.add(customerId);
  }

  failNextCall(error: Error): void {
    this.pendingFailure = error;
  }

  async quote(request: TaxRequest): Promise<TaxQuote> {
    if (this.pendingFailure) {
      const error = this.pendingFailure;
      this.pendingFailure = undefined;
      throw error;
    }
    const rate = this.exemptCustomers.has(request.customerId) ? 0 : this.flatRate;
    const lines = request.lines.map((l) => ({
      sku: l.sku,
      taxCents: Math.round(l.amountCents * rate),
      rate,
    }));
    return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
  }
}
```

يختار جذر تركيب واحد التطبيق. ولا شيء آخر في قاعدة الشيفرة يفحص البيئة.

```typescript
// container.ts
import { HttpTaxService } from "./http-tax-service.js";
import { StubTaxService } from "./stub-tax-service.js";
import { TaxService } from "./tax-service.js";

export interface AppConfig {
  taxProvider: "http" | "stub";
  taxBaseUrl?: string;
  taxApiKey?: string;
}

export function createTaxService(config: AppConfig): TaxService {
  if (config.taxProvider === "stub") return new StubTaxService(0.1);
  if (!config.taxBaseUrl || !config.taxApiKey) {
    throw new Error("taxBaseUrl and taxApiKey are required when taxProvider is 'http'");
  }
  return new HttpTaxService(config.taxBaseUrl, config.taxApiKey);
}
```

تعتمد شيفرة الدفع على الواجهة، وتقودها الاختبارات عبر البديل:

```typescript
// checkout-service.ts
import { TaxService, TaxServiceUnavailable } from "./tax-service.js";

export interface CartLine { sku: string; unitPriceCents: number; quantity: number; taxCode: string }

export class CheckoutService {
  constructor(private readonly tax: TaxService) {}

  async priceOrder(customerId: string, postalCode: string, cart: CartLine[]) {
    const subtotalCents = cart.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
    try {
      const quote = await this.tax.quote({
        customerId,
        shipTo: { country: "US", region: "NY", postalCode },
        lines: cart.map((l) => ({ sku: l.sku, amountCents: l.unitPriceCents * l.quantity, taxCode: l.taxCode })),
      });
      return { subtotalCents, taxCents: quote.totalTaxCents, totalCents: subtotalCents + quote.totalTaxCents, taxEstimated: false };
    } catch (err) {
      if (!(err instanceof TaxServiceUnavailable)) throw err;
      // Let the customer continue; tax is finalized at capture time.
      return { subtotalCents, taxCents: 0, totalCents: subtotalCents, taxEstimated: true };
    }
  }
}

// checkout-service.test.ts (node:test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { StubTaxService } from "./stub-tax-service.js";
import { CartLine, CheckoutService } from "./checkout-service.js";
import { TaxServiceUnavailable } from "./tax-service.js";

const cart: CartLine[] = [{ sku: "MUG-01", unitPriceCents: 1_250, quantity: 2, taxCode: "GENERAL" }];

test("adds tax at the stub's flat rate", async () => {
  const checkout = new CheckoutService(new StubTaxService(0.1));
  const priced = await checkout.priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxCents, 250);
  assert.equal(priced.totalCents, 2_750);
});

test("exempt customers pay no tax", async () => {
  const tax = new StubTaxService(0.1);
  tax.exempt("charity-7");
  const priced = await new CheckoutService(tax).priceOrder("charity-7", "10001", cart);
  assert.equal(priced.taxCents, 0);
});

test("falls back to an estimate when the provider is down", async () => {
  const tax = new StubTaxService();
  tax.failNextCall(new TaxServiceUnavailable("simulated outage"));
  const priced = await new CheckoutService(tax).priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxEstimated, true);
});
```

لاحظ أن اختبار التعطل سيكون شبه مستحيل مقابل بيئة اختبار المورّد. ومع بديل هو ثلاثة أسطر.

## متى تستخدمه

- حين تكون الخدمة الخارجية بطيئة، أو محدودة المعدل، أو مدفوعة لكل استدعاء، أو متقلبة في بيئة اختبارها.
- حين تحتاج إجابات حتمية حتى تستطيع الاختبارات تأكيد قيم دقيقة.
- حين تريد ممارسة مسارات الإخفاق (المهل، واستجابات الأخطاء، والبيانات الجزئية) التي نادرًا ما تنتجها الخدمة الحقيقية عند الطلب.
- حين يكون فريق آخر ما زال يبني الخدمة الحقيقية، واتفقتما على الواجهة.
- حين ينبغي أن يستطيع المطورون الجدد تشغيل التطبيق محليًا بلا اعتمادات أو وصول شبكي.
- حين تعرض نظامك أو تختبر حمله ولا تريد تحميل المزوّد أو الدفع له.

## متى لا تستخدمه

- حين يكون أكثر ما تحتاج التحقق منه التكامل نفسه: صيغ الطلبات، والمصادقة، ورموز الأخطاء. فاستخدم اختبارات العقد أو مجموعة صغيرة مقابل بيئة الاختبار الحقيقية لذلك.
- حين تكون الخدمة سريعة، ومجانية، ومحلية، وموثوقة (مثلًا قاعدة بيانات تشغّلها في حاوية). فالنسخة الحقيقية تعطيك ثقة أكبر بكلفة قليلة.
- حين يتطلب استنساخ سلوك الخدمة بأمانة شيفرة تقارب الخدمة نفسها. فحينها تصون منتجًا ثانيًا، وسينحرف البديل.
- حين تحتاج فحص كيف استُدعيت شيفرتك (الوسائط الدقيقة، وعدد الاستدعاءات). فذلك [الكائن الوهمي](../الكائن-الوهمي/) أو جاسوس اختبار، أداة مختلفة بأهداف مختلفة.
- حين تحتاج عدة تطبيقات، مكتوبة بلغات مختلفة، كلها البديل نفسه. فـ[محاكاة الخدمات](../محاكاة-الخدمات/) على مستوى الشبكة تخدمها كلها من مكان واحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعمل الاختبارات في أجزاء من الثانية بلا شبكة أو اعتمادات. | قد ينحرف البديل عن الخدمة الحقيقية ويخفي أخطاء التكامل. |
| الإجابات حتمية وسهلة التأكيد. | قد يمرر السلوك المبسط (معدل ثابت واحد) أخطاء نطاق. |
| يمكن إطلاق أنماط الإخفاق عند الطلب. | تغريك كل حاجة اختبار جديدة بإضافة منطق إلى البديل. |
| تستطيع الفرق العمل بالتوازي مقابل واجهة متفق عليها. | يتطلب واجهة بوابة وجذر تركيب، تفتقر إليهما بعض قواعد الشيفرة. |
| بلا كلفة لكل استدعاء، أو حصص، أو تعطلات بيئة اختبار. | يعطي ثقة زائفة إن لم يمارس شيء العميل الحقيقي أبدًا. |

التوتر المحوري البساطة مقابل الأمانة. يستحق البديل مكانه بكونه تافهًا: معدل ثابت، أو استجابة ثابتة، أو مفتاح للإخفاق. وكل قطعة واقعية تضيفها تجعل اختبارًا ما أكثر إقناعًا والبديل أغلى إبقاءً صحيحًا. والمخرج الكف عن مطالبة البديل بإثبات التكامل. دع البديل يغطي منطقك، وغطِّ التكامل منفصلًا بمجموعة رقيقة مقابل الخدمة الحقيقية أو بـ[العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) تثبّت ما تعتمد عليه.

## ملاحظات التنفيذ

- **صمّم الواجهة بمصطلحاتك.** إن عكس `TaxService` JSON المورّد، يضطر البديل إلى محاكاة المورّد أيضًا. وواجهة بشكل النطاق تُبقي التطبيقين صغيرين وتتيح لك تغيير المورّدين لاحقًا.
- **أبقِ المفتاح في مكان واحد.** تكفي التهيئة مع مصنع، أو [الإضافة](../الإضافة/) محمّلة بالاسم. وتجنب فحوص البيئة المبعثرة.
- **اجعل خطافات الاختبار صريحة ومحلية.** تنتمي طرق مثل `exempt` و`failNextCall` إلى صنف البديل الملموس، لا إلى الواجهة، حتى لا تستطيع شيفرة الإنتاج استدعاءها. وأنشئ بديلًا جديدًا لكل اختبار لتجنب تسرب الحالة بين الاختبارات.
- **شغّل الاختبارات نفسها على الاثنين.** مجموعة اختبارات عقد مشتركة، معلَّمة على `StubTaxService` و`HttpTaxService`، أرخص طريقة لملاحظة الانحراف. شغّل نصف HTTP ليليًا أو قبل الإصدارات إن كانت بيئة الاختبار بطيئة.
- **لا تشحن البديل مصادفة أبدًا.** أخفق سريعًا عند البدء حين تختار تهيئة الإنتاج البديل، وسجّل أي تطبيق اختير.
- **بديل ثابت، أم مزيّف، أم وهمي؟** إن أعاد البديل قيمًا معلّبة، فهو بديل ثابت بمعنى Meszaros. وإن حمل حالة وتصرّف كنسخة صغيرة من الخدمة (دفتر مدفوعات في الذاكرة يتذكر الرسوم الملتقطة)، فهو [الكائن المزيّف](../الكائن-المزيّف/). ويغطي بديل الخدمة لدى فاولر الاثنين؛ ويشرح مدخل [بديل الاختبار](../بديل-الاختبار/) التصنيف الكامل.
- **تنويعة خارج العملية.** حين لا تستطيع تغيير شيفرة العميل، أو تريد استبدال طبقة HTTP نفسها، شغّل خادم بديل بدلًا من ذلك. وهذا يتدرج إلى [محاكاة الخدمات](../محاكاة-الخدمات/): الفكرة نفسها، لكن الدرز الشبكة لا الواجهة.

## استخدامات معروفة

- مثال فاولر في PoEAA خدمة ضريبة مبيعات مستبدلة بمعدل ثابت، وُسّعت لاحقًا لمعالجة الولايات المعفاة.
- يقدّم [WireMock](https://wiremock.org/) و[Mountebank](https://www.mbtest.dev/) استجابات HTTP بديلة للخدمات التي يستدعيها تطبيقك، الشكل خارج العملية للنمط.
- يعترض [Mock Service Worker](https://mswjs.io/) ‏`fetch` في المتصفحات وNode.js حتى تعمل شيفرة الواجهة الأمامية مقابل واجهات برمجية بديلة أثناء التطوير والاختبارات.
- يقدّم مزوّدو الدفع عادةً أنماط اختبار بأرقام بطاقات خاصة تنجح دائمًا أو تُرفض دائمًا، تنويعة يستضيفها المورّد للفكرة نفسها.

## أنماط ذات صلة

- [البوابة](../البوابة/): الواجهة فوق الخدمة الخارجية التي يطبّقها البديل.
- [الواجهة المنفصلة](../الواجهة-المنفصلة/): تضع عقد البوابة في حزمة العميل حتى تتنوع التطبيقات.
- [الإضافة](../الإضافة/): تربط التطبيق المختار وقت التهيئة لا وقت الترجمة.
- [بديل الاختبار](../بديل-الاختبار/): العائلة العامة؛ وبديل الخدمة بديل اختبار عند حد خدمة خارجية.
- [الكائن المزيّف](../الكائن-المزيّف/): بديل عامل ذو حالة؛ نوع أغنى من بديل الخدمة.
- [الكائن الوهمي](../الكائن-الوهمي/): يتحقق من التفاعلات بدلًا من توفير الإجابات.
- [محاكاة الخدمات](../محاكاة-الخدمات/): الفكرة نفسها مطبقة على مستوى الشبكة، مشتركة عبر الفرق واللغات.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): تُبقي البدائل صادقة بفحص المزوّد الحقيقي مقابل توقعاتك.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يصف الفصل 18، «Base Patterns»، بديل الخدمة. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Service Stub»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serviceStub.html>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. يعرّف Test Stub، وFake Object، وبدائل الاختبار الأخرى. <http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com، 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler، «TestDouble»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. يغطي تغليف خدمات الأطراف الثالثة خلف واجهاتك قبل استبدالها.
- توثيق Pact، اختبار العقود الموجهة من المستهلك. <https://docs.pact.io/>
- ويكيبيديا، «Test stub». <https://en.wikipedia.org/wiki/Test_stub>
