---
title: شبكة البيانات
slug: شبكة-البيانات
category: data
kind: pattern
summary: أعطِ البيانات التحليلية لنطاقات العمل التي تنتجها، وانشرها منتجات بيانات مملوكة على منصة خدمة ذاتية مشتركة، وافرض القواعد المشتركة عبر حوكمة اتحادية مؤتمتة.
aliases:
  - شبكة البيانات
  - معمارية البيانات الموجهة بالنطاقات
  - Data Mesh
  - Domain-oriented data architecture
tags:
  - data-architecture
  - domain-driven-design
  - governance
  - sociotechnical
related:
  - بحيرة-البيانات
  - مستودع-بحيرة-البيانات
  - السياق-المحدود
  - فريق-المنصة
  - الفريق-المتوافق-مع-التدفق
  - قانون-كونواي
  - العقود-الموجهة-من-المستهلك
  - اللغة-المنشورة
---
# شبكة البيانات

## ملخص

شبكة البيانات (Data Mesh) نهج اجتماعي تقني للبيانات التحليلية يملك فيه كل نطاق عمل بياناته ويبنيها ويقدّمها منتجاتٍ، بدلًا من تسليم البيانات الخام إلى فريق بيانات مركزي. وتجعل منصة خدمة ذاتية مشتركة نشر منتج بيانات رخيصًا، وتضع مجموعة حوكمة اتحادية عددًا صغيرًا من القواعد العامة تفرضها المنصة تلقائيًا. وهي تغيير تنظيمي بقدر ما هي تغيير تقني.

## أسماء أخرى

معمارية البيانات الموجهة بالنطاقات (Domain-oriented data architecture). قدّمت Zhamak Dehghani المصطلح عام 2019 أثناء عملها في Thoughtworks.

## الغرض

توسيع البيانات التحليلية مع المؤسسة بوضع مسؤولية البيانات حيث تعيش المعرفة بها، مع إبقاء البيانات عبر النطاقات قابلة للاكتشاف، وموثوقة، وقابلة للتشغيل البيني.

## المشكلة

تخيّل بائع تجزئة لديه فريق بيانات مركزي من اثني عشر مهندسًا. يملكون [بحيرة البيانات](https://en.wikipedia.org/wiki/Data_lake) والمستودع، ويعتمد عليهم كل فريق آخر. يغيّر فريق الدفع طريقة تسجيل الخصومات؛ وبعد ثلاثة أسابيع تُظهر لوحة التسويق قفزة إيرادات غير حقيقية، لأن الخط المركزي لا يزال يفسّر الصيغة القديمة. ويعلم فريق البيانات بذلك من مسؤول تنفيذي غاضب. وهم لا يعرفون نطاق الدفع جيدًا، فيسألون فريق الدفع، الذي يقول إن التغيير كان في ملاحظات الإصدار.

وفي الأثناء طابور طلبات مجموعات البيانات الجديدة طوله شهران. يريد فريق التنفيذ نشر بيانات أزمنة التسليم لفريق خدمة العملاء، لكن يجب أن يمر عبر الفريق المركزي، الذي يجب أن يتعلم ما يعنيه «سُلِّم» في عالم التنفيذ (سُلّم للناقل؟ مُسح عند الباب؟). ويضيف كل مصدر جديد مزيدًا من الخطوط التي لا يفهمها إلا الفريق المركزي، ولا يستطيع الفريق التوظيف بسرعة كافية.

عنق الزجاجة بنيوي. الناس الذين يفهمون البيانات (فرق النطاقات) لا يملكونها تحليليًا، والناس الذين يملكونها (الفريق المركزي) لا يفهمونها. وإضافة مهندسين إلى الفريق المركزي، أو شراء بحيرة أكبر، لا يغيّر ذلك.

## السياق والقوى المؤثرة

- **المعرفة بالنطاق موزعة.** يعيش معنى «الطلب» أو «الشحنة» أو «العميل النشط» في الفرق التي تبني تلك الأنظمة.
- **المركزية تنشئ عنق زجاجة.** يصبح فريق واحد بين كل منتج وكل مستهلك طابورًا.
- **يحتاج المستهلكون الاتساق.** يحتاج المحللون الذين يربطون البيانات عبر النطاقات معرّفات، وصيغًا، وضمانات جودة مشتركة.
- **الاستقلالية تولّد التباعد.** دون معايير مشتركة، تصبح البيانات اللامركزية مستنقعًا من الجداول غير المتوافقة.
- **لدى فرق النطاقات مهارات بيانات ووقت محدودان.** مطالبة كل فريق بتشغيل بنيته التحتية للبيانات من الصفر غير واقعية.
- **الامتثال عام.** تنطبق قواعد الخصوصية، والاحتفاظ، والوصول في كل مكان، أيًّا كان مالك البيانات.

## الحل

تقوم شبكة البيانات على أربعة مبادئ وصفتها Dehghani.

1. **ملكية النطاق.** يملك البيانات التحليلية النطاق الذي ينتجها أو يفهمها أفضل، متوافقًا مع حدود [السياق المحدود](../السياق-المحدود/). يملك فريق الدفع بيانات الدفع التحليلية بالطريقة نفسها التي يملك بها خدمة الدفع.
2. **البيانات بوصفها منتجًا.** كل مجموعة بيانات منشورة *منتج بيانات* له مالك، ومستهلكون، وتوثيق، ومخطط، وأهداف جودة وحداثة، وسياسة إصدارات. وينبغي أن يكون قابلًا للاكتشاف، والعنونة، وموثوقًا، وذاتي الوصف، وقابلًا للتشغيل البيني، وآمنًا.
3. **منصة بيانات بخدمة ذاتية.** يوفر [فريق المنصة](../فريق-المنصة/) التخزين، والخطوط، والفهرس، والتحكم في الوصول، والمراقبة طرقًا معبّدة، حتى يستغرق نشر منتج بيانات أيامًا، لا مهندس بيانات مخصصًا.
4. **الحوكمة الحسابية الاتحادية.** يتفق ممثلون من النطاقات والمنصة على بضعة معايير عامة (المعرّفات، وتصنيف البيانات الشخصية، وصيغ التشغيل البيني)، وتفرضها المنصة في الكود بدلًا من اجتماعات المراجعة.

المشاركون:

- **منتج البيانات**: وحدة المعمارية. يجمع الكود (الخطوط)، والبيانات، والبيانات الوصفية، والبنية التحتية، ويكشف *منافذ مخرجات* مثل الجداول، أو الملفات، أو التدفقات.
- **فريق النطاق**: [الفريق المتوافق مع التدفق](../الفريق-المتوافق-مع-التدفق/) يملك منتج بيانات أو أكثر بجانب خدماته التشغيلية.
- **المنصة**: طبقة الخدمة الذاتية التي توفر منتجات البيانات، وتسجلها في فهرس، وتشغّل فحوص السياسات.
- **مجموعة الحوكمة**: هيئة اتحادية تعرّف السياسات العامة؛ ولا تملك بيانات.
- **المستهلكون**: المحللون، وعلماء البيانات، ومنتجات البيانات الأخرى التي تقرأ منافذ المخرجات.

شبكة البيانات ليست تقنية تثبّتها. تستطيع تنفيذها على مستودع، أو [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/)، أو مزيج؛ والتغيير المحدِّد هو من يملك ماذا وكيف تُطبق المعايير.

## البنية

```mermaid
flowchart TB
    subgraph Checkout domain
        CS[Checkout service] --> CDP[Data product: orders]
    end
    subgraph Fulfillment domain
        FS[Fulfillment service] --> FDP[Data product: shipments]
    end
    subgraph Customer domain
        CDP --> CX[Data product: customer lifetime value]
        FDP --> CX
    end
    PL[Self-serve platform: storage, catalog, policy engine] -.provisions and checks.-> CDP
    PL -.-> FDP
    PL -.-> CX
    GOV[Federated governance] -->|policies as code| PL
    CX --> AN[Analysts and dashboards]
```

ينشر كل نطاق منتجات بيانات من أنظمته الخاصة. وتركّب النطاقات اللاحقة المنتجات المتوافقة مع المصدر في منتجات متوافقة مع المستهلك، مثل القيمة الدائمة للعميل. وتوفر المنصة كل منتج وتفحص كل نشر مقابل سياسات تكتبها مجموعة الحوكمة. ولا يمر أحد عبر فريق خطوط مركزي.

## مثال

تعني الحوكمة الحسابية أن السياسات تعمل كودًا مقابل واصف كل منتج بيانات. تنمذج TypeScript أدناه عقد منتج بيانات، ومجموعة سياسات عامة، وفحص المنصة الذي يمنع النشر حين تخفق سياسة.

```typescript
type Classification = "public" | "internal" | "personal" | "sensitive-personal";

interface Column {
  name: string;
  type: "string" | "int64" | "decimal" | "timestamp" | "boolean";
  classification: Classification;
  description: string;
}

interface OutputPort {
  name: string;
  kind: "table" | "stream" | "file";
  schemaVersion: string; // semantic version
  columns: Column[];
}

interface DataProduct {
  id: string;               // globally addressable, for example "checkout.orders"
  domain: string;
  owner: { team: string; email: string };
  description: string;
  outputPorts: OutputPort[];
  freshnessSloMinutes: number;
  retentionDays: number;
  inputs: string[];         // ids of upstream data products
}

interface PolicyResult { policy: string; passed: boolean; message?: string }
type Policy = (product: DataProduct) => PolicyResult;

// Global policies agreed by the federated governance group.
const policies: Policy[] = [
  (p) => ({
    policy: "has-owner",
    passed: p.owner.team.length > 0 && p.owner.email.includes("@"),
  }),
  (p) => ({
    policy: "id-is-domain-scoped",
    passed: p.id.startsWith(`${p.domain}.`),
    message: `id must start with "${p.domain}."`,
  }),
  (p) => {
    const personal = p.outputPorts.flatMap((port) => port.columns)
      .filter((c) => c.classification.endsWith("personal"));
    return {
      policy: "personal-data-retention",
      passed: personal.length === 0 || p.retentionDays <= 730,
      message: `products with personal data may retain at most 730 days (columns: ${personal.map((c) => c.name).join(", ")})`,
    };
  },
  (p) => ({
    policy: "customer-id-convention",
    passed: p.outputPorts.every((port) =>
      port.columns.every((c) => !/customer/i.test(c.name) || c.name === "customer_id"),
    ),
    message: "use the shared customer_id column name so products join across domains",
  }),
  (p) => ({
    policy: "documented-columns",
    passed: p.outputPorts.every((port) => port.columns.every((c) => c.description.trim().length >= 10)),
  }),
];

export function evaluate(product: DataProduct): PolicyResult[] {
  return policies.map((check) => check(product));
}

export async function publish(product: DataProduct, catalog: { register(p: DataProduct): Promise<void> }): Promise<void> {
  const failures = evaluate(product).filter((r) => !r.passed);
  if (failures.length > 0) {
    const detail = failures.map((f) => `- ${f.policy}${f.message ? `: ${f.message}` : ""}`).join("\n");
    throw new Error(`Data product ${product.id} violates governance policies:\n${detail}`);
  }
  await catalog.register(product);
}

// Usage: the checkout team publishes its orders product from its own repository's CI pipeline.
const orders: DataProduct = {
  id: "checkout.orders",
  domain: "checkout",
  owner: { team: "checkout", email: "checkout-team@example.com" },
  description: "One row per paid order, including discounts as applied at checkout.",
  freshnessSloMinutes: 15,
  retentionDays: 730,
  inputs: [],
  outputPorts: [{
    name: "orders_v2",
    kind: "table",
    schemaVersion: "2.1.0",
    columns: [
      { name: "order_id", type: "string", classification: "internal", description: "Checkout order identifier" },
      { name: "customer_id", type: "string", classification: "personal", description: "Shared customer key across domains" },
      { name: "discount_cents", type: "int64", classification: "internal", description: "Total discount applied at checkout" },
      { name: "paid_at", type: "timestamp", classification: "internal", description: "When payment was captured, UTC" },
    ],
  }],
};

await publish(orders, { register: async (p) => console.log(`registered ${p.id}`) });
```

السياسات صغيرة، وهذا هو المقصود. تملك الحوكمة *ما* يجب أن يكون صحيحًا (للبيانات الشخصية احتفاظ محدود، ومفاتيح العملاء تتشارك اسمًا)؛ وتشغّل المنصة الفحوص على كل تغيير؛ ويقرر فريق النطاق كل شيء آخر. وقاعدة `customer-id-convention` مثال على [اللغة المنشورة](../اللغة-المنشورة/) للربطات عبر النطاقات. وتصبح تغييرات المخطط الكاسرة إصدار منفذ مخرجات جديدًا، يستطيع المستهلكون تثبيته، كما في [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) للواجهات البرمجية.

## متى تستخدمه

- حين يكون لمؤسستك نطاقات وفرق كثيرة، وصار فريق بيانات مركزي عنق الزجاجة لمجموعات البيانات الجديدة.
- حين تملك فرق النطاقات أصلًا خدماتها التشغيلية ولديها، أو تستطيع تنمية، بعض مهارة هندسة البيانات.
- حين ترجع مشكلات جودة البيانات إلى منتجين يغيّرون أشياء يفسّرها فريق مركزي لاحق.
- حين تستطيع تمويل فريق منصة حقيقي لبناء طرق معبّدة للتخزين، والخطوط، والفهرسة، والتحكم في الوصول.
- حين تكون القيادة مستعدة لتغيير الملكية والحوافز، لا الأدوات فقط.

## متى لا تستخدمه

- حين تكون شركتك صغيرة، بفريق منتج أو اثنين؛ فمستودع واحد جيد الإدارة بملكية واضحة أرخص وأسرع.
- حين لا تملك فرق النطاقات قدرة أو تفويضًا لامتلاك منتجات البيانات، فتكون «الملكية» بالاسم فقط.
- حين لا توجد منصة خدمة ذاتية ولا ميزانية لها؛ فمطالبة كل فريق ببناء خطوطه الخاصة تنتج مستنقعًا مجزأً.
- حين تكون مشكلتك الرئيسية تقنية (استعلامات بطيئة، وكلفة تخزين). فشبكة البيانات تعالج التوسع التنظيمي، لا أداء المحرك.
- حين يتطلب تنظيم مركزي قوي أن يتحكم فريق واحد في كل مجموعة بيانات، ولا يمكن جعل نموذج الحوكمة اتحاديًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تزيل الفريق المركزي بوصفه عنق زجاجة | تتطلب تغييرًا تنظيميًا كبيرًا ودعمًا تنفيذيًا |
| يملك البيانات الناس الذين يفهمونها | تتولى فرق النطاقات مهارات جديدة ومهام مناوبة |
| تتحسن الجودة لأن المنتجين مسؤولون أمام المستهلكين | جهد مكرر عبر النطاقات إن كانت المنصة ضعيفة |
| قواعد عامة تُطبق باتساق عبر الأتمتة | يعتمد الاتساق عبر النطاقات على اتفاق الحوكمة فعلًا على المعايير |
| تتوسع مع عدد النطاقات | النجاح صعب القياس؛ ومن السهل إعادة تسمية الصوامع الموجودة وتسميتها شبكة |

التوتر المحوري بين الاستقلالية والتشغيل البيني. ادفع الملكية إلى النطاقات فتحصل على السرعة والمساءلة، لكن كل نطاق سينمذج البيانات بطريقته ما لم تصمد بضعة معايير مشتركة. وادفع المعايير بعيدًا جدًا فتكون قد أعدت إنشاء الفريق المركزي لجنةَ حوكمة. أبقِ السياسات العامة قليلة، واجعلها قابلة للتنفيذ، واستثمر في المنصة حتى يكون فعل الصواب أيضًا الأسهل.

## ملاحظات التنفيذ

- **ابدأ بنطاقين أو ثلاثة.** اختر منتجين بفرق متحمسة ومستهلكين حقيقيين. أثبت المنصة قبل توسيعها.
- **ميّز المنتجات المتوافقة مع المصدر عن المتوافقة مع المستهلك.** تعكس المنتجات المتوافقة مع المصدر حقائق نطاق؛ ويملك المتوافقة مع المستهلك (المجاميع، والميزات) النطاق الذي يحتاجها.
- **عامل منافذ المخرجات كالواجهات البرمجية.** أصدر المخططات، وأعلن الإهمالات، وأبقِ الإصدارات القديمة حية لنافذة محددة.
- **انشر أهداف مستوى الخدمة.** تتيح أهداف الحداثة، والاكتمال، والتوافر للمستهلكين تقرير هل يعتمدون على منتج.
- **لا تخلط بين الفهرس والشبكة.** يجعل الفهرس المنتجات قابلة للعثور؛ والملكية والحوكمة تجعلانها موثوقة.
- **انتبه لـ[قانون كونواي](../قانون-كونواي/).** ستعكس منتجات البيانات حدود الفرق، فحدود الفرق المرسومة بشكل سيئ تنتج منتجات بيانات مرسومة بشكل سيئ.
- **تجنب مستودع خطوط مركزي مشتركًا.** إن ظل كود التحويل لكل نطاق يعيش في مستودع واحد يملكه فريق واحد، فالملكية لم تنتقل.

## استخدامات معروفة

- طوّرت Zhamak Dehghani النهج مع عملاء Thoughtworks ووثّقته في مقاليها عامي 2019 و2020 على martinfowler.com وكتابها عام 2022.
- يتضمن Cloud Adoption Framework من Microsoft إرشادات شبكة البيانات جزءًا من سيناريو التحليلات على نطاق السحابة.
- تنشر منصات مستودعات البحيرات والمستودعات التجارية مثل Databricks وSnowflake مواد مرجعية لتنفيذ منتجات البيانات والمشاركة على مستوى النطاقات على خدماتها.

## أنماط ذات صلة

- [بحيرة البيانات](../بحيرة-البيانات/): المستودع المركزي الذي تتفاعل شبكة البيانات ضده؛ وقد تظل الشبكة تستخدم تخزين البحيرة، مقسّمًا حسب ملكية النطاقات.
- [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/): طبقة تخزين واستعلام شائعة لمنصة الخدمة الذاتية.
- [السياق المحدود](../السياق-المحدود/): حد التصميم الموجه بالنطاق الذي يعرّف عادةً نطاق منتج البيانات.
- [فريق المنصة](../فريق-المنصة/): نوع الفريق الذي يبني منصة البيانات بالخدمة الذاتية.
- [الفريق المتوافق مع التدفق](../الفريق-المتوافق-مع-التدفق/): نوع الفريق الذي يملك منتجات بيانات النطاق.
- [قانون كونواي](../قانون-كونواي/): يفسّر لماذا تتبع معمارية البيانات بنية الفرق، الملاحظة التي تستثمرها شبكة البيانات.
- [اللغة المنشورة](../اللغة-المنشورة/): معرّفات وصيغ مشتركة تجعل المنتجات قابلة للتشغيل البيني.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): تقنية لتطوير مخططات منافذ المخرجات بأمان.

## المراجع وقراءات إضافية

- Zhamak Dehghani، *Data Mesh: Delivering Data-Driven Value at Scale*، O'Reilly Media، 2022. <https://www.oreilly.com/library/view/data-mesh/9781492092384/>
- Zhamak Dehghani، «How to Move Beyond a Monolithic Data Lake to a Distributed Data Mesh»، martinfowler.com، 2019. <https://martinfowler.com/articles/data-monolith-to-mesh.html>
- Zhamak Dehghani، «Data Mesh Principles and Logical Architecture»، martinfowler.com، 2020. <https://martinfowler.com/articles/data-mesh-principles.html>
- Microsoft، «What is a data mesh?»، Cloud Adoption Framework. <https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/scenarios/cloud-scale-analytics/architectures/what-is-data-mesh>
- Matthew Skelton وManuel Pais، *Team Topologies*، IT Revolution، 2019، لأنواع الفرق التي تعتمد عليها الشبكة.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، للسياقات المحدودة واللغات المنشورة.
- Joe Reis وMatt Housley، *Fundamentals of Data Engineering*، O'Reilly Media، 2022، الذي يضع شبكة البيانات بين معماريات البيانات الأخرى. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- ويكيبيديا، «Data mesh». <https://en.wikipedia.org/wiki/Data_mesh>
