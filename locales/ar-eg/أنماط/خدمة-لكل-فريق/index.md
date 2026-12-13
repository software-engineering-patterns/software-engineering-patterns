---
title: خدمة لكل فريق
slug: خدمة-لكل-فريق
category: microservices
kind: pattern
summary: أعطِ كل فريق ملكية حصرية لخدمة واحدة، أو مجموعة صغيرة من الخدمات، تنفذ قدرة تجارية، حتى يستطيع الفريق تغييرها ونشرها دون التنسيق مع غيره.
aliases:
  - خدمة لكل فريق
  - خدمة يملكها فريق
  - أنت تبنيها وأنت تشغّلها
  - Service per Team
  - Team-Owned Service
  - You Build It
  - You Run It
tags:
  - microservices
  - organization
  - team-topology
  - ownership
related:
  - قانون-كونواي
  - مناورة-كونواي-العكسية
  - فريق-البيتزتين
  - التقسيم-حسب-القدرة-التجارية
  - التقسيم-حسب-النطاق-الفرعي
  - العقود-الموجهة-من-المستهلك
  - معمارية-الخدمات-المصغرة
  - الكتلة-الأحادية-المعيارية
---
# خدمة لكل فريق

## ملخص

يقول نمط الخدمة لكل فريق إن كل خدمة يملكها فريق واحد بالضبط، وكل فريق يملك خدمة (أو عنقودًا صغيرًا من الخدمات) متوائمة مع قدرة تجارية أو نطاق فرعي. يصمم الفريق خدمته، ويبنيها، وينشرها، ويشغّلها، ولا تتفاعل الفرق الأخرى معها إلا عبر واجهتها البرمجية. والمغزى الاستقلالية: يستطيع الفريق تسليم تغيير من الفكرة إلى الإنتاج دون انتظار أحد.

## أسماء أخرى

الخدمة التي يملكها فريق (team-owned service). وعبارة «أنت تبنيها، وأنت تشغّلها» (you build it, you run it)، التي استخدمها Werner Vogels في مقابلة عام 2006 عن ممارسات Amazon، تلتقط النصف التشغيلي من الفكرة.

## الغرض

جعل حدود الخدمات وحدود الفرق واحدة، حتى يتحكم الفريق المسؤول عن جزء من العمل في كل الشيفرة والبيانات الخاصة به، ويحدث التنسيق بين الفرق عبر واجهات برمجية مستقرة بدلًا من شيفرة مشتركة وإصدارات مشتركة.

## المشكلة

لدى شركة مدفوعات 80 مهندسًا يعملون على اثنتي عشرة خدمة. والملكية غامضة. فلخدمة الدفع إيداعات من تسعة فرق في الربع الأخير. وغيّر فريق الاحتيال مكتبة تحقق مشتركة، فانكسرت ثلاث خدمات في الإنتاج. وحين تنبّه خدمة دفتر الأستاذ عند الساعة 3 صباحًا، يكون المهندس المناوب من فريق المنصة لم يقرأ شيفرتها قط. ويحتاج كل إصدار اجتماع تنسيق لأن أحدًا ليس متأكدًا تغيير من في أي خدمة.

كان تقسيم المتراصّ إلى خدمات يُفترض أن يتيح للفرق التحرك باستقلال. بدلًا من ذلك، لا يزال على الفرق التزامن، لأن الخدمات لا تخص أحدًا بعينه. والخدمة المصغرة التي تعدّلها خمسة فرق متراصّ باستدعاءات شبكية.

## السياق والقوى المؤثرة

- **استقلالية الفريق.** تتحرك الفرق أسرع حين تستطيع التغيير، والاختبار، والنشر دون إذن من فرق أخرى.
- **الحمل المعرفي.** لا يستطيع الفريق فهم وتشغيل إلا قدر محدود من البرمجيات جيدًا.
- **[قانون كونواي](../قانون-كونواي/).** تميل بنية النظام إلى عكس بنية التواصل في المنظمة، سواء خططت لذلك أم لا.
- **المساءلة.** يجب أن يجيب أحد عن موثوقية كل خدمة، وأمانها، وتطورها.
- **عمل غير متساوٍ.** طلب العمل لا يتوزع بالتساوي؛ تحتاج بعض القدرات عمل ثلاثة فرق هذا الربع ولا شيء تقريبًا في الربع التالي.
- **التعاون عبر الحدود.** لا تزال الميزات التي تمتد عبر الخدمات تحتاج أن تتفق الفرق على الواجهات البرمجية والتوقيت.

## الحل

أسند لكل خدمة فريقًا مالكًا واحدًا، وشكّل الخدمات بحيث تتعلق ملكية كل فريق بمنطقة عمل واحدة. يملك الفريق عادةً خدمة واحدة؛ وقد يملك بضع خدمات وثيقة الصلة، لكن لا يكون لخدمة مالكان أبدًا.

الملكية تعني أن الفريق:

- يقرر التصميم الداخلي للخدمة، ولغتها، ومخزن بياناتها؛
- يحمل حقوق الإيداع والنشر لمستودعها وخط إنتاجها؛
- يشغّل الخدمة في الإنتاج ويكون مناوبًا لها؛
- ينشر الواجهة البرمجية للخدمة ويُصدرها، ويُبقيها متوافقة مع الخلف للمستهلكين.

الفرق الأخرى التي تحتاج تغييرًا تطلبه، أو تساهم عبر طلب سحب يراجعه المالكون، كما تساهم في مشروع مفتوح المصدر.

المشاركون:

- **الفريق**: مجموعة طويلة العمر متعددة الوظائف، صغيرة بما يكفي للتواصل بسهولة. ويحدد الاستدلال [فريق البيتزتين](../فريق-البيتزتين/) الحجم.
- **الخدمة**: وحدة النشر التي يملكها الفريق، يرسمها [التقسيم حسب القدرة التجارية](../التقسيم-حسب-القدرة-التجارية/) أو [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/).
- **عقد الواجهة البرمجية**: الطريقة الوحيدة المدعومة لاستخدام الفرق الأخرى الخدمة؛ كثيرًا ما تحميه [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/).
- **سجل الملكية**: مدخل فهرس خدمات يذكر من يملك ماذا، يُستخدم للتحكم في الوصول، وتوجيه التنبيهات، والأسئلة.

كيف يختلف عن جيرانه: [قانون كونواي](../قانون-كونواي/) هو الملاحظة أن المنظمات تنتج أنظمة على شاكلتها. و[مناورة كونواي العكسية](../مناورة-كونواي-العكسية/) هي استراتيجية إعادة تشكيل الفرق للحصول على المعمارية التي تريدها. وفريق البيتزتين يتعلق بحجم الفريق. والخدمة لكل فريق هي قاعدة الملكية الملموسة التي تربط فريقًا بالشيفرة التي يتحكم فيها.

## البنية

```mermaid
flowchart LR
    subgraph T1[Checkout team]
        S1[Checkout service]
    end
    subgraph T2[Ledger team]
        S2[Ledger service]
    end
    subgraph T3[Fraud team]
        S3[Fraud scoring service]
        S3b[Fraud rules admin]
    end
    S1 -- API --> S2
    S1 -- API --> S3
    S3b -- events --> S3
```

يحوي كل صندوق فريق الخدمات التي يملكها فقط، وكل خدمة تقع في صندوق واحد بالضبط. ولا تعبر الأسهم حدود الفرق إلا عبر واجهات برمجية أو أحداث منشورة. ويملك فريق الاحتيال خدمتين وثيقتي الصلة؛ وهذا مقبول، ما دام لا أحد غيره يملك جزءًا منهما.

## مثال

يجب أن تكون الملكية مقروءة آليًا لتبقى صحيحة. يعمل فحص الفهرس هذا في التكامل المستمر على ملف البيانات الوصفية لكل خدمة. ويفرض الملكية الواحدة، ويحد مقدار ما يملكه فريق، ويشتق توجيه التنبيهات والمراجعين المطلوبين من السجل نفسه.

```typescript
export interface ServiceRecord {
  name: string;
  owner: string;            // exactly one team
  capability: string;
  tier: 1 | 2 | 3;          // 1 = customer-facing, paged 24x7
  repository: string;
}

export interface Team {
  name: string;
  members: readonly string[];
  onCallSchedule: string;
  maxServices: number;      // agreed cognitive-load budget
}

export class OwnershipCatalog {
  private readonly teams: Map<string, Team>;

  constructor(teams: readonly Team[], private readonly services: readonly ServiceRecord[]) {
    this.teams = new Map(teams.map((t) => [t.name, t]));
  }

  validate(): string[] {
    const problems: string[] = [];
    const seen = new Map<string, string>();

    for (const service of this.services) {
      const previous = seen.get(service.name);
      if (previous) problems.push(`${service.name} is claimed by both ${previous} and ${service.owner}`);
      seen.set(service.name, service.owner);

      const team = this.teams.get(service.owner);
      if (!team) problems.push(`${service.name} is owned by unknown team "${service.owner}"`);
      else if (team.members.length > 10) problems.push(`${team.name} has ${team.members.length} members; split the team`);
    }

    for (const team of this.teams.values()) {
      const owned = this.services.filter((s) => s.owner === team.name);
      if (owned.length > team.maxServices) {
        problems.push(`${team.name} owns ${owned.length} services, budget is ${team.maxServices}`);
      }
      const capabilities = new Set(owned.map((s) => s.capability));
      if (capabilities.size > 1) {
        problems.push(`${team.name} spans capabilities: ${[...capabilities].join(", ")}`);
      }
    }
    return problems;
  }

  ownerOf(serviceName: string): Team {
    const record = this.services.find((s) => s.name === serviceName);
    const team = record && this.teams.get(record.owner);
    if (!team) throw new Error(`no owner for ${serviceName}`);
    return team;
  }

  alertRoute(serviceName: string): { schedule: string; urgent: boolean } {
    const record = this.services.find((s) => s.name === serviceName);
    return { schedule: this.ownerOf(serviceName).onCallSchedule, urgent: record?.tier === 1 };
  }
}

// Usage in CI and in the alerting pipeline.
const catalog = new OwnershipCatalog(
  [
    { name: "checkout", members: ["ana", "bo", "chen", "dev", "eli"], onCallSchedule: "checkout-primary", maxServices: 2 },
    { name: "ledger", members: ["fay", "gus", "hana", "ivo"], onCallSchedule: "ledger-primary", maxServices: 2 },
    { name: "fraud", members: ["jo", "kai", "lena", "mo", "nia"], onCallSchedule: "fraud-primary", maxServices: 3 },
  ],
  [
    { name: "checkout-service", owner: "checkout", capability: "checkout", tier: 1, repository: "git@example.com:pay/checkout.git" },
    { name: "ledger-service", owner: "ledger", capability: "accounting", tier: 1, repository: "git@example.com:pay/ledger.git" },
    { name: "fraud-scoring", owner: "fraud", capability: "fraud", tier: 1, repository: "git@example.com:pay/fraud-scoring.git" },
    { name: "fraud-rules-admin", owner: "fraud", capability: "fraud", tier: 3, repository: "git@example.com:pay/fraud-rules.git" },
  ],
);

const problems = catalog.validate();
if (problems.length > 0) throw new Error(`Ownership check failed:\n${problems.join("\n")}`);

console.log(catalog.alertRoute("ledger-service")); // { schedule: "ledger-primary", urgent: true }
```

الفهرس ممل عمدًا. حين يوجد، تقود البيانات نفسها أذونات المستودعات (لا يستطيع الدمج إلا الفريق المالك)، وملف CODEOWNERS، وتوجيه التنبيهات، والجواب عن «من أسأل عن الواجهة البرمجية لدفتر الأستاذ؟». ويمسك فحص القدرة انجرافًا شائعًا: فريق يلتقط بهدوء خدمة غير ذات صلة لأن لديه سعة فائضة، ما يميّع تركيزه ببطء.

## متى تستخدمه

- حين يكون لديك عدة فرق، خمسة أو أكثر تقريبًا، تعمل على منتج واحد ويبطئ بعضها بعضًا.
- حين تكون حدود الخدمات متوائمة أصلًا مع القدرات أو النطاقات الفرعية، أو أنت على وشك رسمها.
- حين تريد أن تملك الفرق عمليات الإنتاج، لا أن تسلّم الخدمات إلى مجموعة عمليات منفصلة.
- حين يكون النشر المتكرر المستقل هدفًا، وقطارات الإصدار المشتركة هي عنق الزجاجة.
- حين تكون المساءلة عن الحوادث وإصلاحات الأمان غير واضحة اليوم.

## متى لا تستخدمه

- حين يكون لديك فريق أو اثنان. فـ[الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) بملكية للوحدات يعطي معظم الاستقلالية ببنية تحتية أقل بكثير.
- حين يهيمن على العمل مبادرات شاملة تلمس كل خدمة كل ربع. فالملكية الثابتة ستخلق طوابير؛ أعد النظر في الحدود أولًا.
- حين تكون الفرق صغيرة جدًا أو قليلة الخبرة جدًا لتشغيل خدمات إنتاجية، ولا يوجد فريق منصة يجعل ذلك سهلًا.
- حين تعيد المنظمة إسناد الأشخاص بين الفرق كل بضعة أشهر. فالملكية تحتاج فرقًا طويلة العمر لتعني شيئًا.
- حين تُغرى بإنشاء خدمة لكل مهندس «لإعطاء الجميع ملكية». فذلك يضاعف الخدمات أبعد بكثير مما تستطيع الفرق تشغيله.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تغيّر الفرق وتنشر باستقلال | تحتاج الميزات الممتدة عبر عدة خدمات تخطيطًا بين الفرق |
| مساءلة واضحة عن الموثوقية، والأمان، وخارطة الطريق | تصبح الفرق المشغولة عنق زجاجة لكل من يعتمد عليها |
| تتراكم خبرة عميقة في كل فريق | جزر معرفية: قلة خارج الفريق يفهمون الخدمة |
| تعارضات دمج واجتماعات تنسيق أقل | جهد مكرر عبر الفرق (أدوات، ومكتبات، وممارسات متشابهة) |
| تعزز حدود الفرق والخدمات بعضها عبر قانون Conway | تصبح إعادات التنظيم مكلفة لأنها تنقل ملكية الخدمات أيضًا |

التوتر المحوري بين الاستقلالية وتدفق العمل. تتيح الملكية الثابتة لكل فريق التحرك سريعًا داخل حده، لكن طلب العمل لا يحترم الحدود. وحين تحتاج قدرة عملًا أكثر مما يستطيع فريقها، إما تنتظر الفرق الأخرى أو تُغرى بتعديل خدمة لا تملكها. عالج ذلك عن قصد: نموذج مساهمة المصدر الداخلي، حيث يقدّم الغرباء تغييرات يراجعها المالكون، يحافظ على الملكية الواحدة دون جعل المالكين عنق زجاجة صلبًا. وإن سبّب حدٌّ هذا الاحتكاك باستمرار، فالتفكيك خاطئ، والإصلاح نقل الحد، لا التخلي عن الملكية.

## ملاحظات التنفيذ

- **دوّن الملكية.** استخدم فهرس خدمات (Backstage خيار مفتوح المصدر شائع) واحتفظ به في التحكم بالإصدارات.
- **افرضها بالأدوات.** ينبغي أن تقرأ أذونات المستودعات، وملفات CODEOWNERS، وخطوط النشر كلها من بيانات الملكية نفسها.
- **ضع ميزانية للحمل المعرفي.** اتفقوا على عدد الخدمات التي يستطيع فريق امتلاكها جيدًا. ويجعل كتاب Team Topologies لـSkelton وPais الحمل المعرفي القيد الأساسي للتحجيم.
- **استثمر في منصة.** لا تستطيع الفرق تشغيل خدماتها إلا إن كانت أدوات النشر، وقابلية الرصد، والمناوبة خدمة ذاتية. وفريق المنصة يجعل الخدمة لكل فريق ميسورة.
- **احمِ الواجهات البرمجية بالعقود.** تتيح اختبارات العقود الموجهة بالمستهلك للمالكين تغيير الداخل بحرية مع الإمساك بتغييرات الواجهات البرمجية الكاسرة قبل الإصدار.
- **خطط لليتامى.** حين يُحل فريق، أعد إسناد خدماته صراحة. فالخدمة بلا مالك في الإنتاج حادثة تنتظر الوقوع.

## استخدامات معروفة

- تملك فرق البيتزتين في Amazon الخدمات من الطرف إلى الطرف؛ ووصف Werner Vogels ممارسة «أنت تبنيها، وأنت تشغّلها» في مقابلة مع Jim Gray في ACM Queue عام 2006.
- أعطى نموذج الفرق (squads) في Spotify الذي نوقش على نطاق واسع كل فرقة ملكية طويلة الأمد لأجزاء من المنتج، وأنشأت Spotify بوابة المطورين Backstage جزئيًا لتسجيل تلك الملكية وكشفها.
- يسرد فهرس microservices.io لـChris Richardson الخدمة لكل فريق نمطًا بجانب أنماط التفكيك التي تنتج الخدمات المملوكة.

## أنماط ذات صلة

- [قانون كونواي](../قانون-كونواي/): القوة التي يعمل هذا النمط معها لا ضدها.
- [مناورة كونواي العكسية](../مناورة-كونواي-العكسية/): إعادة تشكيل الفرق لإنتاج معمارية مرغوبة؛ والخدمة لكل فريق كثيرًا ما تكون النتيجة.
- [فريق البيتزتين](../فريق-البيتزتين/): يحدد حجم الفريق الذي يملك كل خدمة.
- [التقسيم حسب القدرة التجارية](../التقسيم-حسب-القدرة-التجارية/) و[التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/): تنتجان حدود الخدمات التي تملكها الفرق.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): تُبقي الواجهات البرمجية بين الفرق مستقرة دون اجتماعات تنسيق.
- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): الأسلوب المعماري الذي يدعمه نموذج الملكية هذا.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): يطبق ملكية الفريق للوحدة نفسها داخل وحدة نشر واحدة.

## المراجع وقراءات إضافية

- Chris Richardson، «Pattern: Service per team»، microservices.io. <https://microservices.io/patterns/decomposition/service-per-team.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 1. <https://www.manning.com/books/microservices-patterns>
- Matthew Skelton وManuel Pais، *Team Topologies: Organizing Business and Technology Teams for Fast Flow*، IT Revolution، 2019. <https://teamtopologies.com/book>
- Melvin E. Conway، «How Do Committees Invent?»، *Datamation*، أبريل 1968.
- Martin Fowler، «Conway's Law»، martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Martin Fowler، «Two Pizza Team»، martinfowler.com. <https://martinfowler.com/bliki/TwoPizzaTeam.html>
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. <https://martinfowler.com/articles/microservices.html>
- Jim Gray، «A Conversation with Werner Vogels»، *ACM Queue*، المجلد 4، العدد 4، 2006.
- Thoughtworks Technology Radar، «Inverse Conway Maneuver». <https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- ويكيبيديا، «Conway's law». <https://en.wikipedia.org/wiki/Conway%27s_law>
