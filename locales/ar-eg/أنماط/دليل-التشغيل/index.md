---
title: دليل التشغيل
slug: دليل-التشغيل
category: devops
kind: pattern
summary: اكتب مسبقًا الخطوات الملموسة لتشخيص موقف تشغيلي محدد ومعالجته، واربطها من الإنذار الذي يشير إليه، وأتمت الخطوات حين تستقر.
aliases:
  - دليل التشغيل
  - دليل الاستجابة
  - إجراء التشغيل القياسي
  - Runbook
  - Playbook
  - Standard Operating Procedure
tags:
  - site-reliability-engineering
  - incident-response
  - on-call
  - automation
related:
  - قيادة-الحوادث
  - المراجعة-اللاحقة-دون-لوم
  - يوم-المحاكاة
  - التوثيق-كشيفرة
  - هدف-مستوى-الخدمة
  - الإشارات-الذهبية
  - المراقبة-الاصطناعية
  - البنية-التحتية-كشيفرة
---
# دليل التشغيل

## ملخص

دليل التشغيل إجراء مكتوب لموقف تشغيلي واحد: ماذا يعني الإنذار، وكيف تتأكد من المشكلة، وماذا تفحص، وأي الأفعال آمنة، ومتى تصعّد. ويكتبه في ظروف هادئة أشخاص يفهمون النظام، حتى يستطيع أيًّا كان المناوب في الثالثة فجرًا أن يتصرف بسرعة وأمان دون إعادة اكتشاف كل شيء. وأدلة التشغيل الجيدة مربوطة مباشرة من الإنذارات، ومحفوظة بجانب الكود، ومختبرة بالممارسة، وتتحول تدريجيًا إلى أتمتة.

## أسماء أخرى

دليل الاستجابة (Playbook، وهو المصطلح الذي تستخدمه كتب SRE من Google للإرشادات الخاصة بكل إنذار)، و[إجراء التشغيل القياسي](https://en.wikipedia.org/wiki/Standard_operating_procedure) في بيئات العمليات الأكثر رسمية. وتميز بعض المؤسسات بين الاثنين: دليل التشغيل للمهام الروتينية المتكررة، ودليل الاستجابة للاستجابة لصنف من الحوادث. ويغطي هذا المدخل الاثنين، لأن النمط واحد.

## الغرض

تقليل وقت معالجة المواقف التشغيلية المعروفة ومخاطرها بالتقاط معرفة الخبراء خطواتٍ صريحة، وقابلة للتنفيذ، ومتحققًا منها، متاحة بالضبط حيث ومتى يحتاجها المستجيب.

## المشكلة

تستدعي منصة توصيل طعام مهندسها المناوب في الثانية وأربعين دقيقة فجرًا: `PaymentEventsConsumerLag high`. انضم المهندس إلى الفريق قبل ثلاثة أسابيع. والإنذار بلا وصف. فيفتح لوحة المستهلك ويرى التأخر يتصاعد، لكنه لا يعرف هل الأمر عاجل، أو هل يؤثر في العملاء، أو ما الأسباب المعتادة. فيبحث في سجل المحادثات ويجد سلسلة من قبل ثمانية أشهر أعاد فيها أحدهم تشغيل «المستهلك» فتحسنت الأمور. فيعيد تشغيله. ينخفض التأخر لخمس دقائق، ثم يتصاعد مجددًا. وفي الثالثة والنصف يوقظ مهندسًا كبيرًا، يعرف فورًا: رسالة مسمومة عالقة في رأس أحد الأقسام، والإصلاح نقلها إلى موضوع الرسائل الميتة بأمر إداري، ثم إضافة قاعدة إعادة محاولة. وقد فعل المهندس الكبير هذا أربع مرات من قبل. كانت المعرفة تعيش في رأس شخص واحد.

كل تكرار لهذه الحادثة يكلف ساعة من الخدمة المتدهورة، ونوم شخصين، وفعلًا مرتجلًا خطرًا. والأسوأ أن إعادة التشغيل التي بدت مفيدة كانت ضارة: فقد أطلقت إعادة موازنة عطّلت الأقسام السليمة أيضًا لفترة وجيزة.

## السياق والقوى المؤثرة

- **الضغط يُضعف الحكم.** يرتكب الناس الذين يُوقظون ليلًا، تحت الضغط، والعملاء متأثرون، أخطاء ما كانوا ليرتكبوها في وضح النهار. وتساعد قوائم التحقق، كما يوثّق Atul Gawande في *The Checklist Manifesto*.
- **الخبرة موزعة بشكل غير متساوٍ.** تشمل جداول المناوبة أعضاء فريق جددًا وأشخاصًا من فرق أخرى لا يعرفون الخدمة إلا من لوحاتها.
- **الوقت مهم.** تذكر مقدمة كتاب SRE أن تدوين أفضل الممارسات في دليل استجابة مسبقًا أنتج تحسنًا بنحو ثلاثة أضعاف في متوسط وقت الإصلاح مقارنة بالارتجال.
- **الأنظمة تتغير.** دليل تشغيل كُتب لمعمارية العام الماضي قد يكون خطرًا فعليًا اليوم.
- **الكتابة رخيصة؛ والصيانة ليست كذلك.** مئة دليل تشغيل لا يراجعها أحد ستتعفن أسرع من الأنظمة التي تصفها.
- **التكرار يشير إلى الأتمتة.** الإجراء الذي يُتبع يدويًا كل أسبوع [عمل كادح](https://sre.google/sre-book/eliminating-toil/) (toil)، ودليل التشغيل الذي يصفه مواصفة للبرنامج الذي ينبغي أن يحل محله.
- **ليس كل موقف قابلًا للكتابة بسكربت.** تحتاج الإخفاقات الجديدة تشخيصًا وحكمًا، لا وصفة.

## الحل

لكل إنذار ولكل مهمة تشغيلية متكررة، اكتب إجراءً قصيرًا ومحددًا وضعه حيث سينظر المستجيب أولًا: في الإنذار نفسه.

يحتوي دليل التشغيل المفيد على:

- **العنوان والمحفّز**: أي إنذار أو موقف يغطيه، ورابط عودة إلى ذلك الإنذار.
- **الأثر**: ما يعيشه المستخدمون حين ينطلق هذا، ومدى إلحاحه. وهذا يتيح للمستجيب أن يقرر بسرعة هل يعلن حادثة ويستدعي [قيادة الحوادث](../قيادة-الحوادث/).
- **التشخيص**: فحوص ملموسة بأوامر، أو استعلامات، أو روابط لوحات دقيقة، وما تعنيه كل نتيجة. رتّبها من الأرجح والأرخص إلى الأقل ترجيحًا والأغلى.
- **التخفيف**: أفعال تقلل الأثر على المستخدم بسرعة وأمان، مثل التراجع، أو التحويل عند الإخفاق، أو التوسيع، أو تعطيل ميزة، لكلٍّ منها مخاطره وكيفية التحقق من نجاحه.
- **التصعيد**: متى تتوقف عن اتباع دليل التشغيل ومن تتصل به، بما في ذلك مالكو الاعتماديات.
- **الخلفية**: بضعة أسطر عن كيفية عمل المكون وروابط لوثائق المعمارية، للمستجيبين الذين يحتاجون التفكير فيما وراء الخطوات.
- **البيانات الوصفية**: المالك، وتاريخ آخر مراجعة، وآخر مرة استُخدم فيها.

المشاركون:

- **الإنذار**: يحمل رابطًا إلى دليل تشغيله، مثلًا في تعليق توضيحي مثل `runbook_url`.
- **دليل التشغيل**: الوثيقة، ذات الإصدارات مع الخدمة، ويُفضّل أن تُراجع مثل الكود ([التوثيق كشيفرة](../التوثيق-كشيفرة/)).
- **المستجيب**: المهندس المناوب الذي يتبعه ويسجّل ما فعل.
- **الأتمتة**: سكربتات أو أدوات تنفذ الخطوات، بدءًا بالتشخيصات للقراءة فقط وتقدمًا إلى المعالجات الآمنة.
- **حلقة التغذية الراجعة**: تحدّث المراجعات اللاحقة، وأيام المحاكاة، وكل نوبة مناوبة دليل التشغيل حين يختلف الواقع عن الصفحة.

تتطور أدلة التشغيل على طيف: صفحة مكتوبة، ثم صفحة بأوامر جاهزة للنسخ واللصق، ثم أداة تشغّل التشخيصات وتعرض المعالجات للموافقة، وأخيرًا معالجة مؤتمتة بالكامل لا يحتاج فيها الإنذار إنسانًا أبدًا.

## البنية

```mermaid
flowchart LR
    Alert[Alert fires] -->|runbook_url| RB[Runbook]
    RB --> Diag[Diagnostic steps]
    Diag --> Decide{Known cause?}
    Decide -->|yes| Mit[Mitigation steps]
    Decide -->|no| Esc[Escalate or declare incident]
    Mit --> Verify{Impact gone?}
    Verify -->|yes| Record[Record actions in timeline]
    Verify -->|no| Esc
    Record --> Review[Postmortem and runbook update]
    Esc --> Review
    Review -->|edits and automation| RB
```

يرتبط الإنذار مباشرة بدليل تشغيله. ويشغّل المستجيب التشخيصات، التي إما تحدد سببًا معروفًا بتخفيف موثق أو تُظهر أن الموقف جديد، وفي تلك الحالة تكون مهمة دليل التشغيل التسليم السريع إلى التصعيد. وينتهي كل استخدام بسجل لما حدث، وتعيد المراجعة التالية التصحيحات والأتمتة الجديدة إلى دليل التشغيل.

## مثال

تبدأ أدلة التشغيل عادةً بـMarkdown، وهذا جيد. وحالما تستقر الخطوات، يعطيك ترميزها كودًا إجراءات ذات أنواع، وقابلة للاختبار، وقابلة للتدقيق. ويمثّل كود TypeScript أدناه دليل التشغيل سلسلة خطوات، حيث تعمل خطوات التشخيص آليًا وللقراءة فقط، وتتطلب الخطوات المغيِّرة تأكيدًا صريحًا من المستجيب. وتُكتب كل خطوة في الخط الزمني للحادثة.

```typescript
type StepKind = "diagnostic" | "mitigation";

interface StepContext {
  incidentId: string;
  responder: string;
  findings: Map<string, unknown>;
  confirm(question: string): Promise<boolean>;
  log(message: string): Promise<void>;
}

interface RunbookStep {
  id: string;
  kind: StepKind;
  description: string;
  applies?(ctx: StepContext): boolean; // skip steps that do not match the findings
  // Returns "continue", "stop" (resolved), or "escalate".
  run(ctx: StepContext): Promise<"continue" | "stop" | "escalate">;
}

interface Runbook {
  id: string;
  alert: string;
  owner: string;
  lastReviewed: string;
  impact: string;
  escalateTo: string;
  steps: readonly RunbookStep[];
}

export async function execute(runbook: Runbook, ctx: StepContext): Promise<"resolved" | "escalated" | "completed"> {
  await ctx.log(`Started runbook ${runbook.id} (reviewed ${runbook.lastReviewed}). Impact: ${runbook.impact}`);
  for (const step of runbook.steps) {
    if (step.applies && !step.applies(ctx)) continue;
    if (step.kind === "mitigation") {
      const ok = await ctx.confirm(`${step.description}. Run this now?`);
      if (!ok) {
        await ctx.log(`Skipped ${step.id} at responder's request`);
        continue;
      }
    }
    await ctx.log(`Running ${step.id}: ${step.description}`);
    const outcome = await step.run(ctx);
    if (outcome === "stop") {
      await ctx.log(`Resolved by ${step.id}`);
      return "resolved";
    }
    if (outcome === "escalate") {
      await ctx.log(`Escalating to ${runbook.escalateTo} after ${step.id}`);
      return "escalated";
    }
  }
  return "completed";
}
```

هذا دليل التشغيل لإنذار تأخر المستهلك من المشكلة، ومعرفة المهندس الكبير مدونة فيه. وتميز التشخيصات بين رسالة مسمومة (قسم واحد عالق) ونقص السعة (كل الأقسام متأخرة)، ولا تقترح الفعل المطابق إلا بعد ذلك.

```typescript
interface PartitionLag { partition: number; lag: number; committedOffsetAgeSeconds: number }

declare const kafkaAdmin: {
  consumerLag(group: string): Promise<PartitionLag[]>;
  moveHeadToDeadLetter(group: string, topic: string, partition: number): Promise<{ offset: number }>;
};
declare const deployments: { scale(service: string, replicas: number): Promise<void>; replicas(service: string): Promise<number> };

const GROUP = "payment-events-consumer";
const TOPIC = "payment-events";

export const paymentConsumerLag: Runbook = {
  id: "payment-events-consumer-lag",
  alert: "PaymentEventsConsumerLag",
  owner: "payments-platform",
  lastReviewed: "2024-10-02",
  impact: "Order status updates and receipts are delayed; payments themselves still succeed.",
  escalateTo: "payments-platform secondary on-call",
  steps: [
    {
      id: "classify-lag",
      kind: "diagnostic",
      description: "Check whether lag is on one partition (stuck) or all partitions (capacity)",
      async run(ctx) {
        const lags = await kafkaAdmin.consumerLag(GROUP);
        const stuck = lags.filter((p) => p.lag > 1_000 && p.committedOffsetAgeSeconds > 300);
        ctx.findings.set("stuckPartitions", stuck.map((p) => p.partition));
        ctx.findings.set("allLagging", lags.every((p) => p.lag > 1_000));
        await ctx.log(`Stuck partitions: ${stuck.map((p) => p.partition).join(", ") || "none"}`);
        return "continue";
      },
    },
    {
      id: "skip-poison-message",
      kind: "mitigation",
      description: "Move the head message of each stuck partition to the dead-letter topic (do NOT restart the consumer)",
      applies(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        return stuck.length > 0 && stuck.length <= 2; // the poison-message pattern
      },
      async run(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        for (const partition of stuck) {
          const { offset } = await kafkaAdmin.moveHeadToDeadLetter(GROUP, TOPIC, partition);
          await ctx.log(`Moved partition ${partition} offset ${offset} to dead-letter topic`);
        }
        return "stop";
      },
    },
    {
      id: "scale-out",
      kind: "mitigation",
      description: "All partitions lagging: scale the consumer by 50% (max 12 replicas, one per partition)",
      async run(ctx) {
        if (ctx.findings.get("allLagging") !== true) return "escalate"; // unknown shape of lag
        const current = await deployments.replicas(GROUP);
        const target = Math.min(12, Math.ceil(current * 1.5));
        if (target === current) return "escalate";
        await deployments.scale(GROUP, target);
        await ctx.log(`Scaled from ${current} to ${target} replicas; watch lag for 10 minutes`);
        return "stop";
      },
    },
  ],
};
```

ترمّز الملاحظة «do NOT restart the consumer» درس الحادثة التي جعلت فيها إعادة التشغيل الأمور أسوأ. ولأن دليل التشغيل يعيش في مستودع الخدمة، فإن طلب السحب الذي يغير أعداد الأقسام أو سلوك المستهلك هو أيضًا حيث يرى المراجعون دليل التشغيل الذي يعتمد عليها. ويمكن كشف الخطوات نفسها في أداة محادثة أو واجهة سطر أوامر، حتى يستطيع المستجيب المتابعة على هاتف.

## متى تستخدمه

- قد ينطلق إنذار، وقد يكون المستجيب شخصًا لم يبنِ الخدمة.
- يتكرر موقف تشغيلي: نمط إخفاق معروف، أو تدوير شهادة، أو تحويل عند الإخفاق، أو ملء بيانات بأثر رجعي.
- مهمة خطرة أو نادرة بما يكفي لينسى الناس تفاصيلها بين مرة وأخرى، مثل التحويل الإقليمي عند الإخفاق أو استعادة قاعدة بيانات.
- تريد توزيع المناوبة على جدول أكبر، بما في ذلك مهندسون أحدث، دون زيادة المخاطرة.
- أنت في طريقك إلى أتمتة إجراء يدوي وتحتاج مواصفة متفقًا عليها أولًا.

## متى لا تستخدمه

- بديلًا عن إصلاح السبب. إن كان دليل التشغيل نفسه يُنفذ كل أسبوع، فهو يوثق خللًا أو عملًا كادحًا؛ أتمت المشكلة أو أزلها.
- للحوادث الجديدة. لا يستطيع دليل التشغيل توقع كل شيء؛ ومحاولة كتابة واحد لكل إخفاق متصوَّر تنتج مكتبة لا يستطيع أحد البحث فيها. استثمر بدلًا من ذلك في تشخيصات جيدة، و[الإشارات الذهبية](../الإشارات-الذهبية/)، والتصعيد.
- حين لا يملكه أحد ولا يراجعه. دليل تشغيل قديم يخبر المستجيب بالتحويل إلى منطقة خرجت من الخدمة أسوأ من عدم وجود دليل.
- سردًا طويلًا. إن اضطر المستجيب إلى قراءة ثلاث صفحات ليجد الفعل الأول، فأعد كتابته.
- لإنذارات لا ينبغي أن توجد. إن كانت الخطوة الأولى في دليل التشغيل «تجاهل هذا ما لم يستمر ساعة»، فأصلح الإنذار بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقصّر وقت التخفيف لأنماط الإخفاق المعروفة | يجب صيانته مع تغير النظام، وإلا أصبح خطرًا |
| يتيح للمستجيبين الأقل خبرة التصرف بأمان | قد يشجع على الاتباع الآلي للخطوات حين يلزم الحكم |
| يلتقط المعرفة القبلية قبل أن يغادر الناس | كتابة أدلة تشغيل جيدة تأخذ وقتًا من أشخاص مشغولين أصلًا |
| ينشئ مواصفة للأتمتة | تصبح مجموعات أدلة التشغيل الكبيرة صعبة البحث والثقة |
| يجعل أفعال الحوادث متسقة وقابلة للتدقيق | قد يتوقف المستجيبون عن الاستكشاف حالما تنفد خطوات الدليل |

التوتر المحوري بين الوصفة والفهم. يكون دليل التشغيل أعلى قيمة حين يكون محددًا بما يكفي لاتباعه نصف نائم، ومع ذلك فالمواقف الأكثر إيلامًا هي التي لا تطابق أي وصفة. وحلّه بإبقاء أدلة التشغيل قصيرة ومحددة للمواقف المعروفة، وبتضمين «لماذا» دائمًا بجانب «ماذا» حتى يستطيع المستجيبون التفكير حين تنفد الخطوات، وبكتابة نقطة تصعيد واضحة في كل دليل حتى لا يصبح اتباعه أبدًا سببًا لتأخير طلب المساعدة.

## ملاحظات التنفيذ

- **اربط كل إنذار يستدعي المناوب بدليل تشغيل.** تجعل فرق كثيرة رابط دليل التشغيل حقلًا إلزاميًا لأي إنذار قد يستدعي المناوب، وتعامل الرابط المفقود فحصًا فاشلًا في مراجعة إعدادات الإنذارات.
- **ابدأ بالفعل الأول.** ضع الأثر وخطوة التشخيص الأولى في الأعلى. والخلفية في الأسفل.
- **اجعل الأوامر جاهزة للنسخ واللصق.** ضمّن أوامر دقيقة بعناصر نائبة موسومة بوضوح، وروابط إلى لوحات واستعلامات سجلات مرشحة مسبقًا.
- **ضع علامة على الخطوات الخطرة.** قل أي الأفعال لا رجعة فيها، وأيها يحتاج شخصًا ثانيًا، وكيف تتراجع.
- **خزّن أدلة التشغيل مع الكود.** معاملتها بوصفها [توثيقًا كشيفرة](../التوثيق-كشيفرة/) تعني أنها ذات إصدارات، ومراجعة، ومحدّثة في طلب السحب نفسه الذي يحمل التغيير الذي يجعلها خاطئة.
- **مارسها.** [يوم المحاكاة](../يوم-المحاكاة/) الذي يحقن الإخفاق ويجعل أحدهم يتبع دليل التشغيل هو الاختبار الموثوق الوحيد لعمله.
- **حدّث بعد كل استخدام.** اختم كل مراجعة حادثة بسؤال «ما الخاطئ أو الناقص في دليل التشغيل؟». و[المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/) هي المكان الطبيعي.
- **أتمت تدريجيًا.** أتمت التشخيصات للقراءة فقط أولًا، لأنها آمنة وتوفر أكثر الوقت. ثم أضف المعالجات المؤكدة. ولا تؤتمت بالكامل إلا الأفعال المفهومة جيدًا، وغير المتأثرة بالتكرار، والمحدودة، واحتفظ بوصف مقروء للبشر لما تفعله الأتمتة.
- **سجّل تاريخ مراجعة.** نبّه إلى أدلة التشغيل التي لم تُراجع منذ ستة أشهر، وتلك التي تغيرت خدمتها تغيرًا كبيرًا منذ ذلك الحين.

## استخدامات معروفة

- تصون فرق SRE في Google مداخل أدلة استجابة للإنذارات، كما يصف كتاب SRE وفصل المناوبة في *Site Reliability Workbook*.
- ترفق عمليات نشر Prometheus Alertmanager عادةً تعليقًا توضيحيًا `runbook_url` بقواعد الإنذار، وتربط إنذارات kube-prometheus التي يصونها المجتمع بأدلة تشغيل منشورة لكل قاعدة.
- يشغّل AWS Systems Manager Automation أدلة تشغيل (كانت تسمى سابقًا Automation documents) تنفذ مهامًا تشغيلية على موارد AWS.
- ينفذ Azure Automation أدلة تشغيل بـPowerShell وPython للمهام التشغيلية والمعالجة.
- يتيح PagerDuty Runbook Automation، المبني على Rundeck، للمستجيبين تشغيل إجراءات معرّفة مسبقًا من داخل حادثة.

## أنماط ذات صلة

- [قيادة الحوادث](../قيادة-الحوادث/): تنسّق الناس أثناء حادثة كبرى؛ وتوجّه أدلة التشغيل الأفعال التقنية داخلها.
- [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/): تجد ما ساء وتعيد التصحيحات إلى أدلة التشغيل.
- [يوم المحاكاة](../يوم-المحاكاة/): يتمرّن على الإخفاقات حتى تُختبر أدلة التشغيل قبل الحاجة إليها.
- [التوثيق كشيفرة](../التوثيق-كشيفرة/): طريقة تخزين أدلة التشغيل، ومراجعتها، وإدارة إصداراتها بجانب الخدمة.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): تخبر الإنذارات المبنية على الأهداف المستجيبَ بمدى إلحاح الموقف؛ ويقول دليل التشغيل ماذا يفعل.
- [الإشارات الذهبية](../الإشارات-الذهبية/): اللوحات التي تبدأ منها خطوات التشخيص في دليل التشغيل عادةً.
- [المراقبة الاصطناعية](../المراقبة-الاصطناعية/): ينبغي أن ترتبط الفحوص الاصطناعية الفاشلة بدليل تشغيل مثل أي إنذار آخر يستدعي المناوب.
- [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/): وجهة كثير من خطوات دليل التشغيل حالما تُؤتمت تغييرات تصريحية مراجعة.

## المراجع وقراءات إضافية

- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering: How Google Runs Production Systems*، O'Reilly، 2016. انظر المقدمة عن أدلة الاستجابة ومتوسط وقت الإصلاح، والفصل 11، «Being On-Call». <https://sre.google/sre-book/being-on-call/>
- الكتاب نفسه، الفصل 5، «Eliminating Toil». <https://sre.google/sre-book/eliminating-toil/>
- Betsy Beyer وNiall Richard Murphy وDavid K. Rensin وKent Kawahara وStephen Thorne (محررون)، *The Site Reliability Workbook: Practical Ways to Implement SRE*، O'Reilly، 2018، فصل «On-Call». <https://sre.google/workbook/on-call/>
- Atul Gawande، *The Checklist Manifesto: How to Get Things Right*، Metropolitan Books، 2009. <https://www.atulgawande.com/book/the-checklist-manifesto/>
- Thomas A. Limoncelli وStrata R. Chalup وChristina J. Hogan، *The Practice of Cloud System Administration: Designing and Operating Large Distributed Systems*، المجلد 2، Addison-Wesley، 2014.
- Amazon Web Services، «Creating your own runbooks»، AWS Systems Manager User Guide. <https://docs.aws.amazon.com/systems-manager/latest/userguide/automation-documents.html>
- Microsoft، «Azure Automation runbook types». <https://learn.microsoft.com/en-us/azure/automation/automation-runbook-types>
- PagerDuty، توثيق «PagerDuty Incident Response». <https://response.pagerduty.com/>
- Wikipedia، «Runbook». <https://en.wikipedia.org/wiki/Runbook>
