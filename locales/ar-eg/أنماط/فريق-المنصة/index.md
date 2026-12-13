---
title: فريق المنصة
slug: فريق-المنصة
category: organizational
kind: pattern
summary: فريق يبني منصة داخلية ويشغّلها منتجًا، ويقدم قدرات بالخدمة الذاتية تتيح للفرق المتوافقة مع التدفق التسليم دون خبرة عميقة في البنية التحتية.
aliases:
  - فريق المنصة
  - فريق المنصة الداخلية
  - فريق هندسة المنصات
  - Platform Team
  - Internal Platform Team
  - Platform Engineering Team
tags:
  - organization
  - team-topology
  - platform-engineering
  - developer-experience
related:
  - الفريق-المتوافق-مع-التدفق
  - الفريق-التمكيني
  - فريق-النظام-الفرعي-المعقد
  - المسار-الذهبي
  - هيكل-الخدمات-المصغرة
  - تأثير-المنصة-الداخلية
  - استبيان-تجربة-المطورين
  - تجربة-المنتج-ذاتيًا
---
# فريق المنصة

## ملخص

يوفر فريق المنصة خدمات داخلية (النشر، وبيئة التشغيل، ومخازن البيانات، وقابلية الرصد، والهوية) تستهلكها الفرق الأخرى عبر واجهات بالخدمة الذاتية. ويعامل تلك الخدمات منتجًا، عملاؤه الفرق المتوافقة مع التدفق. وغرضه تقليل العبء المعرفي على الفرق المتوافقة مع التدفق حتى تقضي وقتها في تدفق أعمالها.

## أسماء أخرى

فريق المنصة الداخلية (Internal platform team) أو فريق هندسة المنصات (platform engineering team). والمنتج الذي يبنيه يسمى كثيرًا [منصة المطورين الداخلية](https://en.wikipedia.org/wiki/Internal_developer_platform). والتخصص الأوسع هو [هندسة المنصات](https://en.wikipedia.org/wiki/Platform_engineering).

## الغرض

إزالة العمل التقني غير المميِّز من الفرق المتوافقة مع التدفق بتوفير قدرات موثوقة، وموثقة جيدًا، وبالخدمة الذاتية، حتى يحتاج كل فريق متوافق مع التدفق معرفة متخصصة أقل وتسليمات أقل لإيصال عمله إلى الإنتاج.

## المشكلة

لدى شركة حجز سفر اثنا عشر فريق منتج. ويشغّل كلٌّ منها خدماته في السحابة. وكتب كل فريق سكربتات نشره الخاصة، ووحدات Terraform الخاصة به لقواعد البيانات، وإعداد التسجيل الخاص به، وطريقته الخاصة في معالجة الأسرار. ويستخدم ثلاثة منها أدوات مقاييس مختلفة. وحين يتطلب تنبيه أمني من كل خدمة تدوير بيانات الاعتماد وترقيع صورة أساسية، يستغرق ذلك شهرين، لأن اثني عشر فريقًا يجب أن يتعلم كلٌّ منها المسألة، ويجد نسخته من المشكلة، ويصلحها بطريقته.

يقضي المهندسون الجدد شهرهم الأول في تعلم البنية التحتية للفريق بدلًا من نطاق الحجز. ويُسحب كبار المهندسين في كل فريق إلى عمل البنية التحتية. والفرق مستقلة اسميًا، لكن الاستقلالية مكلفة: اثنا عشر حلًا مختلفًا قليلًا لمشكلات غير مميِّزة واحدة.

والإخفاق المعاكس شائع أيضًا. تنشئ الشركة «فريق بنية تحتية» يملك كل الموارد السحابية. فترفع فرق المنتج الآن تذاكر لقاعدة بيانات وتنتظر أسبوعين. ويغرق فريق البنية التحتية في الطلبات، ويصمم أولوياته الخاصة، ويبني أدوات لم يطلبها أحد. فتبدأ الفرق في الالتفاف عليه. ذلك طابور عمليات مركزي، لا منصة.

## السياق والقوى المؤثرة

- **البنية التحتية ضرورية وغير مميِّزة.** يحتاج كل فريق النشر، والمراقبة، ومخازن البيانات، لكن لا أحد منها يكسب العملاء بتلك الأشياء.
- **العبء المعرفي يحد الفرق المتوافقة مع التدفق.** كل أداة إضافية يجب أن يتقنها الفريق تأخذ الانتباه من نطاق أعماله.
- **التذاكر تنشئ طوابير.** يعيد التوفير المبني على التذاكر إدخال التسليمات التي أُنشئت الفرق المتوافقة مع التدفق لإزالتها.
- **الاتساق له قيمة.** القيم الافتراضية المشتركة للأمان، وقابلية الرصد، والامتثال تجعل المنظومة كلها أكثر أمانًا وأسهل تشغيلًا.
- **الاتساق الزائد يخنق.** المنصة الإلزامية التي لا تناسب احتياجات فريق تفرض التفافات أو تمنع اختيارات صالحة.
- **المنصات تميل إلى النمو.** دون انضباط المنتج، تراكم المنصة ميزات لا يستخدمها أحد وتصبح عبئًا بحد ذاتها.

## الحل

أنشئ فريقًا منتجه المنصة وعملاؤه الفرق الداخلية.

- **قدّم القدرات بالخدمة الذاتية.** ينبغي أن تستطيع الفرق إنشاء خدمة، أو قاعدة بيانات، أو لوحة عبر واجهة برمجية، أو أداة سطر أوامر، أو بوابة، أو ملف إعدادات، دون رفع تذكرة. ومصطلح *Team Topologies* لهذا التفاعل هو X-as-a-Service.
- **أدرها منتجًا.** ليكن لها مدير منتج أو مالك، وخارطة طريق، وأبحاث مستخدمين مع الفرق المستهلكة، وتوثيق، وملاحظات إصدار، وأهداف مستوى خدمة للمنصة نفسها.
- **ابدأ بأرق منصة قابلة للحياة.** يؤكد *Team Topologies* على أصغر مجموعة من القدرات تسرّع الفرق بشكل ذي معنى. وأحيانًا تكون صفحة ويكي تصف مجموعة قياسية من الخدمات السحابية. ولا تبنِ أكثر إلا حين يكون الطلب واضحًا.
- **اجعل الطريق المعبّد جذابًا، لا إلزاميًا.** [المسار الذهبي](../المسار-الذهبي/) الأسهل بوضوح من البدائل يكسب التبني بجدارته.
- **ركّب، لا تعِد الاختراع.** غلّف الخدمات السحابية وأدوات المصدر المفتوح خلف واجهة متسقة بدلًا من بنائها من الصفر. فهذا يبعدك عن [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/).

المشاركون:

- **فريق المنصة**: يبني المنصة، ويشغّلها، ويطورها.
- **المنصة**: مجموعة منتقاة من القدرات بالخدمة الذاتية بواجهات وتوثيق واضحين.
- **الفرق المتوافقة مع التدفق**: عملاء المنصة، الذين يستهلكون القدرات خدماتٍ.
- **المزوّدون الأساسيون**: الخدمات السحابية، وأدوات المصدر المفتوح، والفرق الداخلية الأخرى التي تركّبها المنصة.

## البنية

```mermaid
flowchart TB
    subgraph Consumers
        S1[Booking team]
        S2[Search team]
        S3[Payments team]
    end
    subgraph Platform[Internal platform]
        API[Self-service API, CLI, portal]
        D[Deployment]
        DB[Managed databases]
        O[Observability]
        SEC[Secrets and identity]
    end
    PT[Platform team] -- builds and runs --> Platform
    S1 -- X-as-a-Service --> API
    S2 -- X-as-a-Service --> API
    S3 -- X-as-a-Service --> API
    API --> D
    API --> DB
    API --> O
    API --> SEC
    D --> C[(Cloud provider)]
    DB --> C
```

تتفاعل الفرق المتوافقة مع التدفق مع المنصة عبر سطح واحد بالخدمة الذاتية. ولا تتحدث إلى فريق المنصة للعمل الروتيني. وخلف السطح، تركّب المنصة خدمات مزوّد السحابة وأدواته. ويتحدث فريق المنصة إلى عملائه عن خارطة الطريق، لا عن طلبات فردية.

## مثال

كثيرًا ما تبدو الخدمة الذاتية مواصفةً ذات أنواع يودعها الفريق في مستودعه. ويملك فريق المنصة المخطط، والتحقق، والمتحكم الذي يحوّل المواصفة إلى بنية تحتية. وكود TypeScript هذا مكتبة المنصة، منشورة حزمة داخلية. يتحقق من تعريف خدمة، ويطبّق قيمًا افتراضية آمنة، ويرسله إلى واجهة التوفير البرمجية للمنصة.

```typescript
// @acme/platform: owned by the platform team.
export type Tier = "critical" | "standard" | "experimental";

export interface ServiceSpec {
  name: string;
  owner: string; // owning team, used for routing alerts
  tier: Tier;
  runtime: { image: string; port: number; minReplicas?: number; maxReplicas?: number };
  database?: { engine: "postgres"; sizeGb: number };
  slo?: { availability: number; p99LatencyMs: number };
}

export interface ResolvedSpec extends Required<Omit<ServiceSpec, "database" | "slo">> {
  database?: ServiceSpec["database"] & { backups: "daily" | "hourly"; encrypted: true };
  slo: NonNullable<ServiceSpec["slo"]>;
  runtime: Required<ServiceSpec["runtime"]>;
}

export class SpecError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid service spec:\n- ${problems.join("\n- ")}`);
    this.name = "SpecError";
  }
}

const TIER_DEFAULTS: Record<Tier, { minReplicas: number; availability: number; backups: "daily" | "hourly" }> = {
  critical: { minReplicas: 3, availability: 0.999, backups: "hourly" },
  standard: { minReplicas: 2, availability: 0.995, backups: "daily" },
  experimental: { minReplicas: 1, availability: 0.99, backups: "daily" },
};

export function defineService(spec: ServiceSpec): ResolvedSpec {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,39}$/.test(spec.name)) problems.push("name must be 3-40 lowercase letters, digits, or hyphens");
  if (!spec.owner) problems.push("owner is required so alerts reach a team");
  if (!spec.runtime.image.includes("@sha256:")) problems.push("runtime.image must be pinned by digest");
  if (spec.database && spec.database.sizeGb > 500) problems.push("databases over 500 GB need a capacity review");
  if (problems.length > 0) throw new SpecError(problems);

  const defaults = TIER_DEFAULTS[spec.tier];
  const minReplicas = spec.runtime.minReplicas ?? defaults.minReplicas;
  return {
    name: spec.name,
    owner: spec.owner,
    tier: spec.tier,
    runtime: { ...spec.runtime, minReplicas, maxReplicas: spec.runtime.maxReplicas ?? minReplicas * 4 },
    database: spec.database && { ...spec.database, backups: defaults.backups, encrypted: true },
    slo: spec.slo ?? { availability: defaults.availability, p99LatencyMs: 500 },
  };
}

export async function deploy(spec: ResolvedSpec, token: string): Promise<{ url: string; dashboard: string }> {
  const response = await fetch("https://platform.internal.example.com/v1/services", {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(spec),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Platform rejected ${spec.name}: HTTP ${response.status}`);
  return (await response.json()) as { url: string; dashboard: string };
}
```

يستخدمه فريق متوافق مع التدفق ببضعة أسطر في مستودعه. ويشغّل خط أنابيب التكامل المستمر لديه هذا الملف مع كل دمج في الفرع الرئيسي:

```typescript
// booking-service/platform.ts: owned by the booking team.
import { defineService, deploy } from "@acme/platform";

const spec = defineService({
  name: "booking-api",
  owner: "team-booking",
  tier: "critical",
  runtime: { image: "registry.example.com/booking-api@sha256:4f9c2e7a1b", port: 8080 },
  database: { engine: "postgres", sizeGb: 50 },
});

const token = process.env.PLATFORM_TOKEN;
if (!token) throw new Error("PLATFORM_TOKEN is not set");

const { url, dashboard } = await deploy(spec, token);
console.log(`booking-api deployed at ${url}; metrics at ${dashboard}`);
```

لم يكتب فريق الحجز وحدة Terraform قط، ولم يختر جدول نسخ احتياطي، ولم يضبط لوحة. وحصل على نسخ احتياطية كل ساعة وثلاث نسخ متماثلة لأنه أعلن نفسه حرجًا. وحين يصل التنبيه الأمني التالي، يغير فريق المنصة القيم الافتراضية والمتحكم مرة واحدة، وتلتقط كل خدمة التغيير. وانخفض العبء المعرفي لفريق الحجز، ولم يرفع أحد تذكرة.

## متى تستخدمه

- تحل عدة فرق متوافقة مع التدفق مشكلات البنية التحتية نفسها بشكل منفصل وغير متسق.
- تقضي الفرق المتوافقة مع التدفق حصة كبيرة من وقتها في البنية التحتية بدلًا من تدفق أعمالها.
- يحدث التوفير حاليًا عبر تذاكر وطوابير تبطئ التسليم.
- تحتاج أمانًا، أو امتثالًا، أو قابلية رصد متسقة عبر خدمات كثيرة، وتريد توفيرها افتراضيًا لا بالتدقيق.
- المؤسسة كبيرة بما يكفي لتمويل فريق عملاؤه فرق أخرى، عادةً حالما توجد عدة فرق متوافقة مع التدفق.

## متى لا تستخدمه

- لديك فريق منتج أو اثنان. فوثيقة مشتركة تسرد الخدمات السحابية المختارة، أو مكتبة صغيرة لـ[هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/)، منصة أرق وأرخص.
- تخطط لتشكيل فريق المنصة بإعادة تسمية فريق عمليات قائم سيواصل العمل من التذاكر. ذلك تغيير علامة، لا منصة.
- لا يستطيع أحد أداء دور مالك منتج للمنصة. فدون تفكير المنتج، تنمو المنصة ميزات لا يستخدمها أحد.
- تريد فرض طريقة عمل واحدة على كل الفرق بغض النظر عن الملاءمة. فذلك يولّد الالتفافات والاستياء.
- القدرة معرفة متخصصة يستخدمها تدفق أو اثنان، مثل نموذج توصيات. ذلك يناسب [فريق النظام الفرعي المعقد](../فريق-النظام-الفرعي-المعقد/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقلل العبء المعرفي على الفرق المتوافقة مع التدفق | يتطلب استثمارًا مستدامًا في فريق لا يشحن ميزات للعملاء |
| يزيل طوابير التذاكر عبر الخدمة الذاتية | المنصة الضعيفة تصبح عنق زجاجة يعتمد عليه كل فريق |
| يعطي أمانًا، وامتثالًا، وقابلية رصد متسقة افتراضيًا | قد تخفي التجريدات تفاصيل تحتاجها الفرق أحيانًا |
| يصلح المشكلات العابرة مرة واحدة بدلًا من كل فريق | خطر بناء منصة داخلية تعيد اختراع الخدمات السحابية بشكل سيئ |
| يجعل الإعداد الأولي أسرع عبر مسارات قياسية | قد تشعر الفرق ذات الاحتياجات غير المعتادة بالتقييد |

التوتر المحوري بين التوحيد والاستقلالية. تنجح المنصة حين يكون مسارها القياسي ملائمًا لدرجة أن الفرق تختاره، مع السماح لها بالخروج عن المسار حين يكون لديها سبب حقيقي. والمنصات التي تعتمد على الإلزام بدلًا من النفع تميل إلى الابتعاد عما يحتاجه عملاؤها. قِس التبني، والرضا، والوقت الذي يستغرقه فريق لإيصال خدمة جديدة إلى الإنتاج، ودع تلك الأرقام تقود خارطة الطريق.

## ملاحظات التنفيذ

- **تحدّث إلى عملائك.** أجرِ مقابلات منتظمة و[استبيان تجربة المطورين](../استبيان-تجربة-المطورين/) مع الفرق المستهلكة. ورتّب الأولويات حسب ألمهم، لا حسب الاهتمام التقني.
- **استخدم منصتك بنفسك.** [تجربة المنتج ذاتيًا](../تجربة-المنتج-ذاتيًا/) أسرع طريقة لاكتشاف أن قدرة ما مربكة.
- **عامل التوثيق جزءًا من المنتج.** القدرة التي لا يستطيع أحد إيجادها أو فهمها لا تقلل العبء المعرفي.
- **انشر مستويات الخدمة.** المنصة اعتمادية لكل شيء. امنحها أهداف مستوى خدمة، وصفحات حالة، وجدول مناوبة مثل أي خدمة إنتاجية.
- **تعاون لفترة وجيزة، ثم اخدم.** حين تبني قدرة جديدة، اعمل عن قرب مع فريق أو فريقين متوافقين مع التدفق لوقت محدود (نمط التعاون)، ثم انتقل إلى X-as-a-Service حالما تستقر الواجهة.
- **فضّل التركيب.** غلّف الخدمات المُدارة والأدوات الراسخة بدلًا من كتابة مجدولك، أو قاعدة بياناتك، أو محرك التكامل المستمر الخاص بك.
- **ميّزه عن الفريق التمكيني.** يبني فريق المنصة منتجًا تستخدمه الفرق باستمرار. ويبني [الفريق التمكيني](../الفريق-التمكيني/) المهارات في الفرق الأخرى ثم يغادر. ولدى بعض المؤسسات الاثنان، مركزين على التقنية نفسها.
- **المنصات قد تكون طبقية.** قد تبني المنصةَ الكبيرة نفسها عدة فرق، بعضها متوافق مع تدفقات قدرات المنصة، تستهلك منصة أدنى مستوى.

## استخدامات معروفة

- يعرّف *Team Topologies* (2019) فريق المنصة أحد أنواع الفرق الأساسية الأربعة، بجانب الفرق المتوافقة مع التدفق، والتمكينية، وفرق النظام الفرعي المعقد.
- يصف مقال Evan Bottcher عام 2018 «What I Talk About When I Talk About Platforms» على martinfowler.com المنصات بأنها واجهات برمجية، وأدوات، وخدمات، ومعرفة، ودعم بالخدمة الذاتية منظمة منتجًا داخليًا مقنعًا.
- نشرت مجموعة TAG App Delivery في Cloud Native Computing Foundation (CNCF) ورقة Platforms White Paper تصف قدرات المنصات الداخلية وسماتها للحوسبة السحابية الأصلية.
- يُستخدم Backstage، الذي فتحت Spotify مصدره وهو الآن مشروع في CNCF، كثيرًا بوابةً لمنصات المطورين الداخلية.

## أنماط ذات صلة

- [الفريق المتوافق مع التدفق](../الفريق-المتوافق-مع-التدفق/): عميل فريق المنصة.
- [الفريق التمكيني](../الفريق-التمكيني/): يبني القدرة في الفرق الأخرى عبر التدريب بدلًا من توفير منتج.
- [فريق النظام الفرعي المعقد](../فريق-النظام-الفرعي-المعقد/): يملك مكونات متخصصة بدلًا من بنية تحتية عامة.
- [المسار الذهبي](../المسار-الذهبي/): الطريق المدعوم والموصى به عبر المنصة.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): مكتبة مشتركة قد تكون من أوائل منتجات المنصة.
- [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/): النمط المضاد لإعادة بناء الأنظمة الأساسية بدلًا من تركيبها.
- [استبيان تجربة المطورين](../استبيان-تجربة-المطورين/): طريقة لسماع عملاء المنصة.
- [تجربة المنتج ذاتيًا](../تجربة-المنتج-ذاتيًا/): استخدام المنصة بنفسك لإيجاد حوافها الخشنة.

## المراجع وقراءات إضافية

- Matthew Skelton وManuel Pais، *Team Topologies: Organizing Business and Technology Teams for Fast Flow*، IT Revolution، 2019. <https://teamtopologies.com/book>
- Evan Bottcher، «What I Talk About When I Talk About Platforms»، martinfowler.com، 2018. <https://martinfowler.com/articles/talk-about-platforms.html>
- CNCF TAG App Delivery، «Platforms White Paper». <https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Martin Fowler، «Team Topologies»، martinfowler.com، 2023. <https://martinfowler.com/bliki/TeamTopologies.html>
- Team Topologies، «Key Concepts». <https://teamtopologies.com/key-concepts>
- Nicole Forsgren وJez Humble وGene Kim، *Accelerate: The Science of Lean Software and DevOps*، IT Revolution، 2018. <https://itrevolution.com/product/accelerate/>
- Wikipedia، «Platform engineering». <https://en.wikipedia.org/wiki/Platform_engineering>
- Wikipedia، «Internal developer platform». <https://en.wikipedia.org/wiki/Internal_developer_platform>
