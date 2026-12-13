---
title: النطاق الفرعي الداعم
slug: النطاق-الفرعي-الداعم
category: domain-driven-design
kind: pattern
summary: جزء من العمل خاص بطريقة تشغيلك ويعتمد عليه الأساسي، لكنه لا يميّزك، فتبنيه بنفسك بأبسط ما تستطيع.
aliases:
  - النطاق الفرعي الداعم
  - Supporting Subdomain
tags:
  - strategic-design
  - domain-modeling
  - build-versus-buy
  - team-organization
related:
  - النطاق-الأساسي
  - النطاق-الفرعي-العام
  - السياق-المحدود
  - خريطة-السياقات
  - العميل-والمورّد
  - نص-المعاملة
  - التقسيم-حسب-النطاق-الفرعي
  - طبقة-مكافحة-الفساد
---
# النطاق الفرعي الداعم

## ملخص

النطاق الفرعي الداعم جزء من العمل موجود بسبب طريقتك الخاصة في التشغيل، فلا يبيعه أي مورّد، لكنه ليس ما يختارك العملاء من أجله. يعتمد عليه [النطاق الأساسي](../النطاق-الأساسي/)، ولهذا يجب أن يعمل، لكنه لا يستحق أعمق جهد نمذجة لديك. ويقول النمط أن تتعرف عليه، وتعطيه حدًا واضحًا، وتبنيه بأبسط تصميم يلبي الحاجة، كثيرًا [نص المعاملة](../نص-المعاملة/) أو تطبيق CRUD، موظفًا ومحكومًا وفقًا لذلك.

## الغرض

إعطاء قدرة ضرورية خاصة بالعمل الاستثمار الذي تحتاجه بالضبط: ما يكفي لتكون موثوقة وتخدم الأساسي جيدًا، ولا أكثر، حتى تبقى موهبة النمذجة والانتباه مركزين على النطاق الأساسي.

## المشكلة

خذ وساطة شحن رقمية. ينشر الشاحنون الحمولات؛ ويجد الوسيط ناقلين بالشاحنات لنقلها. وتتنافس الشركة بمحرك التسعير والمطابقة، الذي يتنبأ بكلفة مسار الأسبوع القادم ويعرض كل حمولة على الناقل الأرجح قبولًا بهامش جيد. ذلك المحرك النطاق الأساسي، ويحصل على أقوى المهندسين.

لكن قبل عرض حمولة على أي ناقل، يجب تسجيله. يتحقق الوسيط من أن سلطة التشغيل للناقل نشطة، وأن شهادة تأمينه تغطي قيمة البضاعة، وأنه وقّع اتفاقية الوسيط والناقل، وأنه ليس على قائمة داخلية للحظر بعد حادثة سرقة. وتعكس هذه القواعد شهية المخاطرة وعقود هذا الوسيط تحديدًا. ولا يوجد منتج في السوق يفعلها بالطريقة التي يحتاجونها، وغطت أدوات الامتثال العامة التي قيّموها نصفها فقط.

ينتج نمطا إخفاق. في الأول، يُعامل التسجيل فكرة لاحقة: بضعة سكربتات وجدول بيانات تصونه العمليات. ويعرض محرك المطابقة حمولات على ناقلين انقضى تأمينهم الشهر الماضي، وتتحمل الشركة مطالبة. وفي الثاني، يعطي فريق متحمس التسجيل المعاملة الكاملة: [التجميعة](../التجميعة/) غنية، وأحداث نطاق، ومصادر أحداث، وخارطة طريق لستة أشهر. فيصبح التسجيل جميلًا ويتأخر محرك التسعير عن منافس. ولم يسأل أي فريق أي نوع من النطاقات الفرعية هو التسجيل.

## السياق والقوى المؤثرة

- **يحتاجه الأساسي.** إن أخفقت القدرة الداعمة، ينتج الأساسي نتائج خاطئة أو غير قانونية.
- **لا أحد يبيعه.** إنه يشفّر عملياتك، أو عقودك، أو قواعدك الخاصة، فالشراء ليس خيارًا، أو تلائم المنتجات المتاحة بشكل سيئ.
- **لا يميّز.** لن يلاحظ العملاء تصميمًا أكثر أناقة هنا. لا يلاحظون إلا حين ينكسر.
- **المنطق متواضع عادةً.** معظم النطاقات الفرعية الداعمة إدخال بيانات، وتحقق، وسير عمل، وتقارير، لا ثوابت معقدة.
- **يميل الكود البسيط إلى التعفن.** قد ينزلق «أبقه بسيطًا» إلى «لا أحد يملكه»، وهكذا يحدث سيناريو جدول البيانات.
- **قد يتحول التصنيف.** مجال داعم يتبين أنه مصدر ميزة قد يحتاج ترقية إلى أساسي، بإعادة التصميم التي يقتضيها ذلك.

## الحل

صنّف كل نطاق فرعي، وحين يكون أحدها خاصًا بالعمل لكن غير مميِّز، عامله داعمًا:

1. **ابنه داخليًا، ببساطة.** فضّل أقل معمارية تعقيدًا تبقيه صحيحًا: شاشات CRUD، أو [نص المعاملة](../نص-المعاملة/)، أو [السجل النشط](../السجل-النشط/)، أو أداة منخفضة الكود، أو خدمة صغيرة. واحجز تقنيات [نموذج النطاق](../نموذج-النطاق/) الغنية للأساسي.
2. **أعطه حدًا.** ضعه في [السياق المحدود](../السياق-المحدود/) خاص به حتى لا تتشابك بياناته ومفرداته مع الأساسي. وكثيرًا ما يكفي مخطط خاص به.
3. **اعرض ما يحتاجه الأساسي، بمصطلحات الأساسي.** نادرًا ما يحتاج الأساسي النموذج الداعم كله. بل يحتاج إجابة: «هل هذا الناقل مؤهل لهذه الحمولة؟» انشر تلك الإجابة واجهةً ضيقة.
4. **اتفق على العلاقة.** في [خريطة السياقات](../خريطة-السياقات/)، الأساسي عادةً عميل مصب للسياق الداعم، في ترتيب [العميل والمورّد](../العميل-والمورّد/) تقود فيه احتياجات الأساسي أولويات الفريق الداعم.
5. **وظّفه بحكمة.** يستطيع مطورون مبتدئون، أو مجموعة منصة، أو فريق خارجي امتلاك نطاق فرعي داعم جيدًا، ما دام أحد مسؤولًا بوضوح.

المشاركون:

- **النطاق الأساسي**: المستهلك الذي يعتمد صوابه على القدرة الداعمة.
- **النطاق الفرعي الداعم**: القدرة الخاصة بالعمل، المنفذة بتصميم بسيط.
- **الواجهة المنشورة**: سطح استعلام أو أمر صغير مستقر يستدعيه الأساسي.
- **المالك**: فريق مسمى مسؤول عن إبقاء السياق الداعم موثوقًا.

التمييز الرئيسي عن [النطاق الفرعي العام](../النطاق-الفرعي-العام/) من أين يأتي الحل. العام يعني «لدى الجميع هذه المشكلة بالطريقة نفسها»، فتشتري أو تعتمد. والداعم يعني «هذا خاص بنا لكنه ليس سبب فوزنا»، فتبني، برخص.

## البنية

```mermaid
flowchart LR
    subgraph Core["Core: pricing and matching"]
        ME[Load matcher]
    end
    subgraph Supporting["Supporting: carrier onboarding"]
        API[[Eligibility interface]]
        TS[Onboarding scripts]
        DB[(Carrier records)]
        UI[Ops admin screens]
    end
    subgraph Generic["Generic"]
        FMCSA[Authority lookup service]
    end
    ME -->|isEligible carrier, load| API
    API --> TS
    TS --> DB
    UI --> TS
    TS --> FMCSA
```

يسأل مطابق الحمولات سؤالًا واحدًا عبر واجهة الأهلية. وخلفها، سياق التسجيل بسيط: شاشات إدارة وسكربتات تقرأ سجلات الناقلين وتكتبها وتستدعي أحيانًا بحثًا خارجيًا في السلطة. ولا يرى الأساسي أبدًا شهادات التأمين أو إصدارات الاتفاقيات، بل فقط نعم أو لا مع الأسباب.

## مثال

يعرض سياق التسجيل سؤالًا واحدًا. نوعه مصمم حول ما يحتاج الأساسي تقريره، لا حول كيف يخزّن التسجيل البيانات.

```typescript
// Published interface of the supporting context.
export type IneligibilityReason =
  | "authority-inactive"
  | "insurance-expired"
  | "insurance-below-cargo-value"
  | "agreement-unsigned"
  | "blocked";

export type Eligibility =
  | { eligible: true }
  | { eligible: false; reasons: IneligibilityReason[] };

export interface CarrierEligibility {
  check(carrierId: string, load: { cargoValueCents: number; pickupDate: Date }): Promise<Eligibility>;
}
```

في الداخل، التنفيذ بسيط عمدًا. إنه نص معاملة فوق بضعة جداول. ولا توجد تجميعات أو أحداث نطاق لأن القواعد قائمة تحقق قصيرة وتتغير البيانات عبر شاشات الإدارة.

```typescript
interface CarrierRow {
  id: string;
  authorityStatus: "active" | "inactive" | "revoked";
  insuranceExpiresOn: Date | null;
  cargoCoverageCents: number;
  agreementSignedVersion: number | null;
  blockedReason: string | null;
}

interface Database {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

const CURRENT_AGREEMENT_VERSION = 4;

export class SqlCarrierEligibility implements CarrierEligibility {
  constructor(private readonly db: Database) {}

  async check(
    carrierId: string,
    load: { cargoValueCents: number; pickupDate: Date },
  ): Promise<Eligibility> {
    const carrier = await this.db.queryOne<CarrierRow>(
      `SELECT id, authority_status AS "authorityStatus",
              insurance_expires_on AS "insuranceExpiresOn",
              cargo_coverage_cents AS "cargoCoverageCents",
              agreement_signed_version AS "agreementSignedVersion",
              blocked_reason AS "blockedReason"
         FROM carriers WHERE id = $1`,
      [carrierId],
    );
    if (!carrier) throw new Error(`Unknown carrier ${carrierId}`);

    const reasons: IneligibilityReason[] = [];
    if (carrier.authorityStatus !== "active") reasons.push("authority-inactive");
    if (!carrier.insuranceExpiresOn || carrier.insuranceExpiresOn < load.pickupDate) {
      reasons.push("insurance-expired");
    } else if (carrier.cargoCoverageCents < load.cargoValueCents) {
      reasons.push("insurance-below-cargo-value");
    }
    if ((carrier.agreementSignedVersion ?? 0) < CURRENT_AGREEMENT_VERSION) {
      reasons.push("agreement-unsigned");
    }
    if (carrier.blockedReason !== null) reasons.push("blocked");

    return reasons.length === 0 ? { eligible: true } : { eligible: false, reasons };
  }
}
```

أما النطاق الأساسي، في المقابل، فله نموذج أغنى. يستهلك الأهلية مدخلًا واحدًا بين كثيرين ويبقي انتباهه على ما يجيده.

```typescript
interface Load {
  id: string;
  laneId: string;
  cargoValueCents: number;
  pickupDate: Date;
}

interface CarrierCandidate {
  carrierId: string;
  acceptanceProbability: number; // from the pricing model
  expectedMarginCents: number;
}

interface CandidateRanker {
  rank(load: Load): Promise<CarrierCandidate[]>;
}

export class LoadOfferPlanner {
  constructor(
    private readonly ranker: CandidateRanker,
    private readonly eligibility: CarrierEligibility,
  ) {}

  async planOffers(load: Load, maxOffers: number): Promise<CarrierCandidate[]> {
    const ranked = await this.ranker.rank(load);
    const offers: CarrierCandidate[] = [];

    for (const candidate of ranked) {
      if (offers.length === maxOffers) break;
      const result = await this.eligibility.check(candidate.carrierId, load);
      if (result.eligible) offers.push(candidate);
    }
    return offers;
  }
}

// Usage
declare const ranker: CandidateRanker;
declare const db: Database;
const planner = new LoadOfferPlanner(ranker, new SqlCarrierEligibility(db));
const offers = await planner.planOffers(
  { id: "LD-88213", laneId: "CHI-ATL", cargoValueCents: 18_500_000, pickupDate: new Date("2026-12-14") },
  3,
);
console.log(offers.map((o) => o.carrierId));
```

عدم التماثل هو المغزى. كود التسجيل نحو 50 سطرًا من المنطق البسيط يستطيع موظف جديد تغييره في يومه الثاني. ومحرك المطابقة حيث تستثمر الشركة في النماذج، والتجارب، والتصميم الدقيق. وكلاهما مختبَر، ولكليهما مالكون، والحد بينهما واجهة واحدة.

## متى تستخدمه

- حين تكون القدرة مطلوبة للأساسي لكن العملاء لن يختاروك بسببها.
- حين تعكس عملياتك، أو عقودك، أو سياساتك الخاصة، فلا يلائم أي منتج جاهز دون تخصيص كثيف.
- حين يكون منطق العمل متواضعًا: تحقق، وخطوات سير عمل، والتقاط بيانات، وتقارير.
- حين تحتاج أن تقرر كم من الهندسة تستثمر في جزء من النظام وتريد إجابة مبدئية.
- حين تقسم كتلة أحادية بـ[التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/) وتحتاج ترتيب السياقات حسب القيمة الاستراتيجية.
- حين تريد إعطاء فريق أقل خبرة أو خارجي مجالًا محدودًا جيدًا أقل خطرًا ليملكه.

## متى لا تستخدمه

- حين يحله منتج أو أداة مفتوحة المصدر ناضجة جيدًا أصلًا. فهو حينها عام: اشترِ أو اعتمد بدلًا من البناء.
- حين يكون المجال حيث تتنافس فعلًا، حتى إن بدا عاديًا. إن كان تدفق تسجيل أفضل سبب تفضيل الناقلين لوساطتك، فسيكون التسجيل أساسيًا.
- حين يكون المنطق معقدًا حقًا، بثوابت متفاعلة وتغييرات قواعد متكررة من خبراء النطاق. سينهار تصميم بسيط؛ عامله بعناية أكبر، واسأل هل هو داعم حقًا.
- حين يكون النظام كله صغيرًا بما يكفي لأن يكون التصنيف الاستراتيجي مراسم. فقد لا يحتاجه فريق من ثلاثة أشخاص بقاعدة كود واحدة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يركّز جهد النمذجة على الأساسي | قد تصبح التصاميم البسيطة صعبة التغيير إن نما التعقيد دون ملاحظة |
| يلائم العمل بالضبط، على عكس منتج عام | تبنيه وتصونه بنفسك، بلا مورّد يشاركك الكلفة |
| يصبح التوظيف والإسناد الخارجي الأقل مهارة وكلفة ممكنين | قد تؤدي المكانة المنخفضة إلى الإهمال والتحلل الهادئ |
| يحد الحد الواضح الضرر حين يكون فوضويًا من الداخل | قد تتطلب الترقية إلى أساسي لاحقًا إعادة كتابة |
| سريع التسليم بـCRUD، أو السكربتات، أو الأدوات منخفضة الكود | لا يزال يجب صيانة عقود التكامل مع الأساسي |

التوتر المحوري بين الاقتصاد والصواب. تريد إنفاق أقل ما يمكن على قدرة لا تكسبك مالًا مباشرة، لكن الأساسي لا يستطيع أن يكون صحيحًا إن كانت هذه القدرة خاطئة. ويحسم النمط ذلك بفصل «البسيط» عن «المهمل»: أبقِ التصميم بسيطًا، لكن أعطِ السياق مالكًا واضحًا، واختبارات، وواجهة ضيقة مستقرة. وانتبه للإشارات على أن التصنيف تغير، مثل تكاثر القواعد، أو طلب خبراء النطاق تغييرات متكررة، أو بدء العمل في الحديث عن القدرة نقطة بيع.

## ملاحظات التنفيذ

- **صمم الواجهة من جانب الأساسي.** اسأل أي قرار يتخذه الأساسي واعرض ذلك بالضبط. وتتيح لك الواجهة الضيقة أيضًا إعادة بناء الداخل لاحقًا دون كسر الأساسي.
- **لا تستعر نموذج الأساسي.** مشاركة أصناف الكيانات بين الأساسي وسياق داعم تقرن معدلات تغيّرهما. وإن وجب أن تشارك، فاجعلها [النواة المشتركة](../النواة-المشتركة/) صغيرة صريحة.
- **أبقِ الملكية صريحة.** «الجميع يملك التسجيل» تعني لا أحد. ضع السياق على خارطة طريق فريق.
- **الكود المنخفض مشروع هنا.** قد تكون أدوات الإدارة الداخلية، أو منتجات سير العمل، أو جداول البيانات بواجهة برمجية التنفيذ الصحيح، ما دامت الواجهة إلى الأساسي مستقرة ومختبرة.
- **تتبّع التعقيد.** إن نبتت في نصوص المعاملات قواعد مكررة وحالات خاصة، فأعد الهيكلة نحو نموذج نطاق، أو أعد التصنيف.
- **استخدم التصنيف في التخطيط.** تجعل مخططات النطاق الأساسي، التي تضع كل نطاق فرعي على محوري تمايز العمل وتعقيد النموذج، المحادثة عن الاستثمار ملموسة.

## استخدامات معروفة

- يبني *Implementing Domain-Driven Design* لـVaughn Vernon عينته الجارية، شركة SaaS خيالية، حول سياقات محدودة مصنفة بمفردات الأساسي والداعم والعام.
- يستخدم *Learning Domain-Driven Design* لـVlad Khononov أنواع النطاقات الفرعية الثلاثة، والنطاقات الفرعية الداعمة موصوفة بتمايز عمل منخفض ومنطق بسيط، أساسًا لاختيار أنماط التنفيذ مثل نص المعاملة مقابل نموذج النطاق.
- يطبق Azure Architecture Center من Microsoft التصنيف في سيناريوه المرجعي لتوصيل الطائرات المسيّرة: الشحن وإدارة الطائرات المسيّرة أساسيان، والفوترة نطاق فرعي داعم يحتاج تطويرًا مخصصًا لكنه ليس ميزة تنافسية.

## أنماط ذات صلة

- [النطاق الأساسي](../النطاق-الأساسي/): الجزء المميِّز الذي يوجد النطاق الفرعي الداعم لخدمته.
- [النطاق الفرعي العام](../النطاق-الفرعي-العام/): غير مميِّز أيضًا، لكنه شائع لدى كل عمل، فتشتريه بدلًا من بنائه.
- [السياق المحدود](../السياق-المحدود/): الحد الذي يتيح لنطاق فرعي داعم البقاء بسيطًا دون التسرب إلى الأساسي.
- [خريطة السياقات](../خريطة-السياقات/): تسجّل كيف يرتبط السياق الداعم بالأساسي.
- [العميل والمورّد](../العميل-والمورّد/): علاقة الفرق المعتادة، والأساسي عميلًا.
- [نص المعاملة](../نص-المعاملة/): أسلوب تنفيذ شائع مناسب للمنطق الداعم.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): مفيدة حين يكون السياق الداعم نظامًا موروثًا لا يزال يجب أن يستشيره الأساسي.
- [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/): يستخدم هذا التصنيف لتشكيل الخدمات.

## المراجع وقراءات إضافية

- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 2، «Domains, Subdomains, and Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الجزء الرابع، «Strategic Design». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021، الفصلان 1 و10. <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft، «Using domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew، «Core Domain Charts»، GitHub. <https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، عن Transaction Script وDomain Model طريقتين بديلتين لتنظيم منطق النطاق.
- ويكيبيديا، «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
