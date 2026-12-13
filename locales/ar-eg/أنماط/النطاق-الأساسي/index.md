---
title: النطاق الأساسي
slug: النطاق-الأساسي
category: domain-driven-design
kind: pattern
summary: حدد جزء النطاق الذي يعطي العمل ميزته التنافسية، وركّز فيه أفضل الناس، وأعمق النمذجة، وأدق التصميم.
aliases:
  - النطاق الأساسي
  - النطاق الفرعي الأساسي
  - Core Domain
  - Core Subdomain
tags:
  - domain-driven-design
  - strategic-design
  - distillation
  - prioritization
related:
  - النطاق-الفرعي-العام
  - النطاق-الفرعي-الداعم
  - السياق-المحدود
  - اللغة-المشتركة
  - نموذج-النطاق
  - خريطة-السياقات
  - التقسيم-حسب-النطاق-الفرعي
  - لم-يُخترع-هنا
---
# النطاق الأساسي

## ملخص

النطاق الأساسي جزء نطاق عملك الذي يجعل العمل متميزًا: القدرة التي يختارك العملاء من أجلها ولا يستطيع المنافسون نسخها بسهولة. ويطلب منك التصميم الموجه بالنطاق إيجاده، وتسميته، وإنفاق جهد غير متناسب عليه، مع معاملة كل شيء آخر داعمًا أو عامًا وحله بأرخص ما هو معقول. ويقدّمه Evans مركزًا لـ«التقطير»، عمل فصل الجوهري عن العرضي في نموذج كبير.

## أسماء أخرى

النطاق الفرعي الأساسي (Core Subdomain)، المصطلح المستخدم في كتابي Vernon وKhononov وفي كثير من كتابات DDD الحالية حين يُميَّز فضاء المشكلة (النطاق الفرعي) عن فضاء الحل (السياق المحدود).

## الغرض

تركيز موهبة التصميم وجهده الشحيحين على جزء النظام الذي يخلق فيه التميز أكبر قيمة عمل، وتجنب إنفاق ذلك الجهد على قدرات يستطيع أي حل جاهز كفء توفيرها.

## المشكلة

تربط شركة ناشئة للوساطة في الشحن الشاحنين الذين يحتاجون نقل حمولات بسائقي الشاحنات المستقلين ذوي السعة الفارغة. ويعتقد مؤسسوها أن ميزتها التسعير: تقديم سعر للشاحن يكسب الحمولة مع ترك هامش بعد الدفع للناقل، بناءً على تاريخ المسار، والموسمية، وسرعة تغطية الحمولات المشابهة.

بعد ثمانية عشر شهرًا، بنى فريق الهندسة المكون من اثني عشر شخصًا الكثير. كتبوا مصادقة المستخدمين الخاصة بهم بقواعد كلمات المرور وتسجيل الدخول متعدد العوامل. وبنوا محرك فوترة بتوليد PDF ورسائل مطالبة بالبريد. وبنوا ماسحًا للمستندات لبوالص الشحن، ونظام دردشة للمرسلين، وسير عمل لتسجيل الناقلين بفحوص شهادات التأمين. وكان كلٌّ منها مبنيًا جيدًا.

أما التسعير، فهو صيغة جدول بيانات منقولة إلى دالة واحدة بجدول هوامش مكتوب في الكود. وعمل أكثر المهندسين خبرة على نظام الدردشة لأنه كان مثيرًا تقنيًا. وحين يطلق منافس تسعيرًا أذكى، تخسر الشركة الناشئة مسارات كانت تكسبها، وليس لديها نموذج غني بما يكفي للاستجابة بسرعة.

لم يخطئ أي قرار منفرد. ببساطة لم يسأل الفريق قط بأي جزء من النظام سيعيش العمل أو يموت، فتدفق الجهد إلى ما كان عاجلًا أو ممتعًا.

## السياق والقوى المؤثرة

- **الجهد محدود.** لكل نظام أجزاء أكثر مما يستطيع أي فريق جعله ممتازًا. وتحدث خيارات أين يُستثمر سواء اتخذها أحد عن قصد أم لا.
- **ليست كل الأجزاء متساوية.** بعض القدرات تميّز العمل؛ ومعظمها ضروري لكنه عادي.
- **المثير ليس كالقيّم.** ينجذب المطورون نحو المشكلات الصعبة تقنيًا، التي كثيرًا ما تكون بنية تحتية عامة.
- **للمشكلات العامة حلول موجودة.** المصادقة، والفوترة، وتسليم البريد، وتخزين المستندات مشكلات محلولة بمنتجات وخدمات ناضجة.
- **كثيرًا ما يكون الأساسي الأصعب نمذجة.** إنه حيث معرفة النطاق عميقة، وضمنية، ومتغيرة، ما يجعل إتقانه صعبًا وبطيئًا.
- **تتغير الاستراتيجية.** ما هو أساسي اليوم قد يصبح سلعة غدًا، وتظهر مجالات أساسية جديدة.

## الحل

قطّر النموذج. حدد، مع العمل، أي جزء من النطاق هو الأساسي، واجعل ذلك الجزء سهل التمييز عن الكتلة الكبيرة من النموذج والكود الداعمين. أبقِ الأساسي صغيرًا وضع فيه أقدر الناس لديك. وأنفق الجهد هناك لإيجاد نموذج عميق وتصميم مرن بما يكفي لمواكبة العمل. وينبغي أن يُبرَّر كل استثمار في مكان آخر بمدى خدمته للأساسي.

عمليًا، يعني هذا تصنيف النطاقات الفرعية إلى ثلاثة أنواع:

- **النطاق الأساسي**: مميِّز، ومعقد، ومتغير. ابنه داخليًا بأقوى الناس لديك و[نموذج النطاق](../نموذج-النطاق/) غني.
- **[النطاق الفرعي الداعم](../النطاق-الفرعي-الداعم/)**: خاص بعملك لكنه ليس مصدر ميزة. ابنه ببساطة، أو أسنده لجهة خارجية؛ وكثيرًا ما يكفي [نص المعاملة](../نص-المعاملة/) أو تطبيق CRUD.
- **[النطاق الفرعي العام](../النطاق-الفرعي-العام/)**: مشكلات لدى كل عمل. اشترِ، أو اشترك، أو اعتمد المصدر المفتوح.

المشاركون:

- **النطاق الأساسي** والسياق المحدود (أو السياقات) التي تنفذه.
- **خبراء النطاق** الذين يحملون المعرفة العميقة، الضمنية كثيرًا، التي يجب أن يلتقطها النموذج الأساسي.
- **أقوى المطورين**، المعيّنون هناك عن قصد والمبقون هناك مدة كافية لبناء العمق.
- **بيان رؤية النطاق**: مستند قصير، بمصطلحات Evans، يصف النطاق الأساسي وقيمته حتى يتفق الجميع على ماهيته.
- **النطاقات الفرعية الداعمة والعامة**، المبقاة أبسط عمدًا والمتصلة بالأساسي عبر حدود واضحة.

تساعد تقنيات التقطير لدى Evans على جعل الأساسي مرئيًا: بيان رؤية النطاق لوصفه، وأساسي مُبرز لتعليمه في التوثيق، وآليات متماسكة ونطاقات فرعية عامة مستخرجة منه، وأساسي معزول حين تتشابك المفاهيم الأساسية بالداعمة.

## البنية

```mermaid
flowchart TB
    subgraph Core["Core domain: lane pricing"]
        Pricing["Rich domain model<br/>LaneQuote, MarketSignal, MarginPolicy"]
    end
    subgraph Supporting["Supporting subdomains"]
        Onboarding["Carrier onboarding<br/>(simple CRUD)"]
        Tracking["Load tracking"]
    end
    subgraph Generic["Generic subdomains"]
        Auth["Identity provider<br/>(bought)"]
        Billing["Invoicing service<br/>(bought)"]
        Email["Email delivery<br/>(bought)"]
    end
    Pricing --> Tracking
    Onboarding --> Pricing
    Pricing --> Billing
    Onboarding --> Auth
    Tracking --> Email
```

يقبع الأساسي في المركز، مبنيًا داخليًا بعناية. وتُبنى النطاقات الفرعية الداعمة ببساطة، لأنها يجب أن تلائم العمل لكنها لا تميّزه. وتُشترى النطاقات الفرعية العامة وتُدمج عبر محوّلات رقيقة أو [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/). وعلى [خريطة السياقات](../خريطة-السياقات/) تستطيع إظهار التصنيف نفسه لونًا أو وسومًا، ما يجعل المحادثات عن التوظيف والاستثمار ملموسة.

## مثال

تعيد شركة الوساطة بناء التسعير نموذجًا غنيًا، بمفاهيم صريحة يستخدمها خبراء النطاق: المسارات، وإشارات السوق، وهامش مستهدف يضع حدًا أدنى للعرض، وتفسير لكل سعر حتى يثق به الوسطاء. وتبقى الاهتمامات العامة (إرسال العرض بالبريد) خلف منفذ رقيق.

```typescript
// ----- Core domain: lane pricing. Rich, explicit, tested in depth. -----
export type Equipment = "dry_van" | "reefer" | "flatbed";

export class Lane {
  constructor(readonly originZip3: string, readonly destinationZip3: string, readonly equipment: Equipment) {
    if (!/^\d{3}$/.test(originZip3) || !/^\d{3}$/.test(destinationZip3)) throw new Error("Lanes use 3-digit ZIP prefixes");
  }
  get key(): string {
    return `${this.originZip3}>${this.destinationZip3}:${this.equipment}`;
  }
}

export interface MarketSignal {
  medianCarrierRatePerMile: number; // what carriers accepted on this lane recently
  loadToTruckRatio: number;         // above 1 means more loads than trucks
  hoursToCoverP50: number;          // how long similar loads took to find a carrier
}

export interface MarginPolicy {
  targetMargin: number; // 0.15 means 15% over expected carrier cost
  floorMargin: number;  // never quote below this
}

export interface QuoteLine { label: string; amountCents: number }

export class LaneQuote {
  private constructor(
    readonly lane: Lane,
    readonly miles: number,
    readonly expectedCarrierCostCents: number,
    readonly shipperPriceCents: number,
    readonly explanation: readonly QuoteLine[],
  ) {}

  get marginCents(): number {
    return this.shipperPriceCents - this.expectedCarrierCostCents;
  }

  static price(lane: Lane, miles: number, signal: MarketSignal, policy: MarginPolicy, pickupInHours: number): LaneQuote {
    const base = Math.round(signal.medianCarrierRatePerMile * miles * 100);

    // Tight markets and urgent pickups raise what we will have to pay a carrier.
    const tightness = Math.min(Math.max(signal.loadToTruckRatio - 1, 0) * 0.08, 0.25);
    const urgency = pickupInHours < signal.hoursToCoverP50 ? 0.06 : 0;
    const expectedCarrierCost = Math.round(base * (1 + tightness + urgency));

    const margin = Math.max(policy.targetMargin - tightness / 2, policy.floorMargin);
    const shipperPrice = Math.round(expectedCarrierCost * (1 + margin));

    return new LaneQuote(lane, miles, expectedCarrierCost, shipperPrice, [
      { label: `Market rate, ${miles} mi`, amountCents: base },
      { label: "Capacity tightness", amountCents: Math.round(base * tightness) },
      { label: "Short-notice pickup", amountCents: Math.round(base * urgency) },
      { label: `Brokerage margin (${(margin * 100).toFixed(1)}%)`, amountCents: shipperPrice - expectedCarrierCost },
    ]);
  }
}

// ----- Generic subdomain: notifications. Bought, wrapped thinly. -----
export interface QuoteMailer {
  send(to: string, subject: string, lines: readonly QuoteLine[], totalCents: number): Promise<void>;
}

// ----- Application service: coordinates core and generic parts. -----
export class QuoteShipperService {
  constructor(
    private readonly signals: { forLane(lane: Lane): Promise<MarketSignal> },
    private readonly policy: MarginPolicy,
    private readonly mailer: QuoteMailer,
  ) {}

  async quote(shipperEmail: string, lane: Lane, miles: number, pickupInHours: number): Promise<LaneQuote> {
    const signal = await this.signals.forLane(lane);
    const quote = LaneQuote.price(lane, miles, signal, this.policy, pickupInHours);
    await this.mailer.send(shipperEmail, `Your quote for ${lane.key}`, quote.explanation, quote.shipperPriceCents);
    return quote;
  }
}
```

الاستخدام، مع خدمة البريد العامة مستبدلة كما سيكون محوّل المورّد:

```typescript
const service = new QuoteShipperService(
  { forLane: async () => ({ medianCarrierRatePerMile: 2.35, loadToTruckRatio: 2.5, hoursToCoverP50: 18 }) },
  { targetMargin: 0.15, floorMargin: 0.08 },
  { send: async (to, subject) => console.log(`mail to ${to}: ${subject}`) },
);

const quote = await service.quote("ops@shipper.example", new Lane("606", "752", "reefer"), 925, 12);
console.log(quote.shipperPriceCents, quote.marginCents);
```

انظر أين التطور. لنموذج التسعير مفاهيم مسماة، وثوابت، وتفسيرات، لأن ذلك حيث يتنافس العمل وحيث سيظل الوسطاء ومحللو التسعير يطلبون تغييرات. وخدمة البريد واجهة بدالة واحدة، تنفذها SDK مورّد. ولا تظهر المصادقة والفوترة إطلاقًا، لأن الشركة الناشئة استبدلت نسخها المصنوعة محليًا بخدمات مشتراة ونقلت أولئك المهندسين إلى التسعير.

## متى تستخدمه

- حين تبني نظامًا لعمل بعدة قدرات متميزة وسعة هندسية محدودة.
- حين تحتاج أن تقرر ما تبني، وما تشتري، وما تسند لجهة خارجية.
- حين تعيّن الناس في فرق وتريد أقوى المنمذجين حيث يهمون أكثر.
- حين يكون جهد تصميم نظامك موزعًا بالتساوي، أو مركزًا على أجزاء مثيرة تقنيًا لكنها غير مميِّزة.
- حين تقسم نظامًا إلى خدمات أو وحدات وتريد حدودًا تعكس قيمة العمل (انظر [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/)).
- حين تكتب مستند رؤية أو استراتيجية لمنتج وتحتاج ذكر ما يجعله يستحق البناء.

## متى لا تستخدمه

- حين يكون المنتج كله طبقة رقيقة فوق قدرات عامة، بلا جزء يميّز العمل. اشترِ أو جمّع؛ فلا شيء لتقطيره.
- حين تبني أداة صغيرة قصيرة العمر سيكلف فيها التصنيف أكثر مما يوفر.
- حين تستخدم الوسم لإقصاء كل شيء آخر. لا تزال النطاقات الفرعية الداعمة والعامة تحتاج أن تعمل جيدًا؛ و«غير أساسي» تعني «أبسط»، لا «مهمل».
- حين لم يقرر العمل استراتيجيته. لا يستطيع المهندسون اكتشاف النطاق الأساسي وحدهم؛ إنه يأتي من محادثات مع القيادة وخبراء النطاق.
- حين تُغرى بإعلان كل نطاق فرعي أساسيًا. إن كان كل شيء أساسيًا، فلا شيء كذلك، ولا يعطيك النمط أي إرشاد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يركّز أفضل الناس والتصميم على ما يخلق أكبر قيمة | يتطلب اتفاقًا على استراتيجية العمل، وهو صعب سياسيًا أحيانًا |
| يبرر شراء القدرات العامة أو إسنادها لجهة خارجية، موفرًا الوقت والمال | قد تحبط الوسوم الفرق العاملة على المجالات الداعمة أو العامة |
| يعطي مبررًا واضحًا لقرارات التوظيف، والتسلسل، والبناء أو الشراء | يتحول الأساسي مع الوقت؛ وتتقادم التصنيفات إن لم تُراجع |
| يبقي الأساسي صغيرًا ومركزًا، ما يجعل النمذجة العميقة ممكنة | تجلب الحلول العامة المشتراة قيود الموردين وعمل التكامل |
| ينشئ مفردات مشتركة لمناقشة الاستثمار بين المهندسين والعمل | سوء تحديد الأساسي يهدر الجهد نفسه الذي يحاول النمط تركيزه |

التوتر المحوري التركيز مقابل الاكتمال. يجب أن تعمل كل قدرة في منتج، لكن قليلًا منها فقط يستحق أفضل جهدك. والتركيز على الأساسي يعني قبول «جيد بما يكفي» في مكان آخر، وهذا يجده بعض المهندسين وأصحاب المصلحة غير مريح. والإخفاق المعاكس أسوأ: نظام مصقول بالتساوي جزؤه الأهم ليس أفضل من جزء منافس. قرر الأساسي مع العمل، وراجع القرار مع تحرك السوق، ودع قرار البناء، أو الشراء، أو [الإسناد لجهة خارجية](https://en.wikipedia.org/wiki/Outsourcing) لكل نطاق فرعي آخر ينبع منه.

## ملاحظات التنفيذ

- **اكتب بيان رؤية النطاق.** صفحة واحدة، تصف النطاق الأساسي وعرض قيمته، متفق عليها مع قادة العمل. إنها تنهي جدالات كثيرة.
- **استخدم [اللغة المشتركة](../اللغة-المشتركة/) بعمق في الأساسي.** الأساسي حيث تؤتي اللغة الدقيقة أكثر ثمارها. استثمر في المحادثات مع خبراء النطاق وأبقِ أسماء الكود متوافقة مع أسمائهم.
- **أبقِ الأساسي صغيرًا.** استخرج الآليات العامة (خوارزميات الجدولة، ووحدات القياس، وحسابات الأسعار) إلى وحدات متماسكة حتى لا يحمل الأساسي إلا ما هو مميِّز.
- **احمِ الأساسي من الأنظمة العامة.** ادمج الخدمات المشتراة عبر محوّلات أو طبقة مكافحة فساد حتى لا تتسرب نماذج الموردين إلى أهم كودك. ولا تصبح [الممتثل](../الممتثل/) في الأساسي.
- **وظّفه عن قصد.** ضع المنمذجين ذوي الخبرة في الأساسي وأبقهم هناك. وتدويرهم للخارج بعد كل مشروع يرمي معرفة نطاق اكتُسبت بصعوبة.
- **احذر [لم يُخترع هنا](../لم-يُخترع-هنا/).** الجذب لبناء الأشياء العامة داخليًا قوي. اسأل هل يقوّي العمل الأساسي؛ وإن لم يكن، فاشترِ.
- **راجع بانتظام.** تساعدك أدوات مثل خرائط Wardley أو مخططات النطاق الأساسي من DDD Crew على مراجعة هل لا يزال نطاق فرعي مميِّزًا أم صار سلعة.

## استخدامات معروفة

- يقدّم *Domain-Driven Design* لـEvans (2003) النطاق الأساسي في الجزء الرابع، «Strategic Design»، محورًا للتقطير.
- تصنّف إرشادات Microsoft للخدمات المصغرة النطاقات الفرعية لسيناريوها المرجعي لتوصيل الطائرات المسيّرة إلى أساسية (الشحن، وإدارة الطائرات المسيّرة)، وداعمة (الفوترة)، وعامة (حسابات المستخدمين، ومركز الاتصال).
- يبني *Learning Domain-Driven Design* لـVlad Khononov فصول تصميمه الاستراتيجي على تصنيف الأساسي والداعم والعام، رابطًا كلًّا منها بقرارات البناء، أو الإسناد، أو الشراء.

## أنماط ذات صلة

- [النطاق الفرعي العام](../النطاق-الفرعي-العام/): قدرات يحتاجها كل عمل؛ اشترها أو أعد استخدامها حتى يحصل الأساسي على الجهد.
- [النطاق الفرعي الداعم](../النطاق-الفرعي-الداعم/): خاص بالعمل لكنه غير مميِّز؛ ابنه ببساطة.
- [السياق المحدود](../السياق-المحدود/): حد فضاء الحل الذي ينفذ الأساسي؛ ومثاليًا يكون للأساسي سياقه الخاص.
- [اللغة المشتركة](../اللغة-المشتركة/): الأكثر قيمة، والأدق صيانة، في الأساسي.
- [نموذج النطاق](../نموذج-النطاق/): أسلوب النمذجة الغني الذي يبرره الأساسي وكثيرًا ما لا تحتاجه النطاقات الفرعية الأبسط.
- [خريطة السياقات](../خريطة-السياقات/): تُظهر كيف يرتبط الأساسي بالسياقات الأخرى ويُحمى منها.
- [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/): يستخدم تصنيف النطاقات الفرعية لتعريف حدود الخدمات.
- [لم يُخترع هنا](../لم-يُخترع-هنا/): النمط المضاد لبناء قدرات عامة كان ينبغي شراؤها، ما يجوّع الأساسي.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 15، «Distillation». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 2، «Domains, Subdomains, and Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016.
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly Media، 2021، الفصل 1، «Analyzing Business Domains». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft، «Using domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Chris Richardson، «Pattern: Decompose by subdomain»، microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- DDD Crew، «Core Domain Charts». <https://github.com/ddd-crew/core-domain-charts>
- ويكيبيديا، «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
