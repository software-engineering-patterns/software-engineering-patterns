---
title: قيادة الحوادث
slug: قيادة-الحوادث
category: devops
kind: pattern
summary: أثناء حادثة خطيرة، أعطِ شخصًا واحدًا مهمة صريحة هي تنسيق الاستجابة، وافصل تلك المهمة عن الإصلاح العملي، وأسند أدوارًا واضحة أخرى حتى يعمل مستجيبون كثيرون فريقًا واحدًا.
aliases:
  - قيادة الحوادث
  - نظام قيادة الحوادث
  - قائد الحادثة
  - أدوار إدارة الحوادث
  - Incident Command
  - Incident Command System
  - Incident Commander
  - Incident Management Roles
tags:
  - incident-management
  - site-reliability-engineering
  - on-call
  - coordination
related:
  - المراجعة-اللاحقة-دون-لوم
  - دليل-التشغيل
  - يوم-المحاكاة
  - هدف-مستوى-الخدمة
  - الإشارات-الذهبية
  - المطوّر-البطل
  - ميزانية-الأخطاء
---
# قيادة الحوادث

## ملخص

قيادة الحوادث بنية خفيفة لإدارة حادثة خطيرة. ينسّق شخص واحد، هو قائد الحادثة: يضع الأولويات، ويسند العمل، ويتخذ القرارات، ويبقي التواصل متدفقًا، بينما يحقق أشخاص آخرون بأدوار مسماة، ويصلحون، ويتحدثون إلى أصحاب المصلحة. والبنية مستعارة من خدمات الطوارئ وتتوسع من استدعاء لشخصين إلى انقطاع يشمل عشرات المهندسين عبر الفرق.

## أسماء أخرى

نظام قيادة الحوادث (Incident Command System أو ICS)، ونموذج قائد الحادثة (Incident Commander أو IC)، وأدوار إدارة الحوادث (Incident Management Roles). وفي أدبيات SRE يوصف كثيرًا ببساطة بـ«إدارة الحوادث».

## الغرض

تحويل حشد من المستجيبين حسني النية إلى فريق منسّق، حتى لا يتكرر العمل، وتُتخذ القرارات، ولا تُتخذ أفعال خطرة بالتوازي، ويحصل أصحاب المصلحة على تحديثات منتظمة ودقيقة، كل ذلك بينما يبقى أصحاب أعمق معرفة تقنية مركزين على المشكلة.

## المشكلة

في الساعة 02:40 تبدأ واجهة المدفوعات البرمجية في إعادة أخطاء. يُستدعى المهندس المناوب، ويفتح قناة محادثة، ويبدأ الحفر. وفي غضون عشرين دقيقة يصبح في القناة ثلاثون شخصًا. ويقرر مهندسان باستقلال التراجع عن خدمتين مختلفتين. ويعيد أحدهم تشغيل قاعدة البيانات الرئيسية «ليرى إن كان ذلك يساعد» بينما آخر في منتصف قراءة سجلاتها. ويطلب مدير الحالة كل خمس دقائق في القناة نفسها، فيتوقف المهندس المناوب، وهو الوحيد الذي لديه نظرية عاملة، عن التصحيح ليجيب. ولا يعرف دعم العملاء ماذا يقول للمتصلين. ولا يتذكر أحد من فحص موازن الأحمال بالفعل.

كل شخص في تلك القناة كفء ويحاول المساعدة. والإخفاق إخفاق تنسيق. فدون أدوار صريحة، ينجرف الأكبر أقدمية أو الأعلى صوتًا إلى القيادة، وكثيرًا بينما يكتب الأوامر أيضًا، فلا يؤدي أيًّا من المهمتين جيدًا. والمعلومات مبعثرة، والقرارات ضمنية، ويدوم الانقطاع أطول مما تطلبته المشكلة التقنية. وبعد ذلك لا يستطيع أحد إعادة بناء من فعل ماذا، وهو ما يجعل [مراجعة لاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/) مفيدة أصعب بكثير.

## السياق والقوى المؤثرة

- **التصحيح والتنسيق يتنافسان على الانتباه.** الشخص الأعمق في السجلات أسوأ من يُكلّف أيضًا بالإجابة عن أسئلة الحالة وإسناد العمل.
- **مستجيبون أكثر قد يعني تعافيًا أبطأ.** بعد حفنة من الناس، تكرر المجموعات غير المهيكلة العمل ويطأ بعضها بعضًا. و[نطاق الإشراف](https://en.wikipedia.org/wiki/Span_of_control) الفعال محدود.
- **أصحاب المصلحة يحتاجون معلومات.** يريد المسؤولون التنفيذيون، والدعم، والعملاء تحديثات، وإن لم يحصلوا عليها وفق جدول فسيقاطعون المستجيبين ليسألوا.
- **التغييرات أثناء الحادثة خطرة.** قد يتفاعل تخفيفان متزامنان، ولا يستطيع أحد معرفة أيهما ساعد.
- **الحوادث تتفاوت في الحجم.** البنية الثقيلة جدًا ستُتخطى في الحوادث الصغيرة؛ والخفيفة جدًا ستنهار في الكبيرة.
- **الناس يتعبون.** تحتاج الحوادث الطويلة تسليمات، والتسليمات تفقد السياق ما لم تحفظه البنية.

## الحل

تبنَّ مجموعة صغيرة من الأدوار المعروفة جيدًا وبروتوكولًا بسيطًا، مشتقين من [نظام قيادة الحوادث](https://en.wikipedia.org/wiki/Incident_Command_System) الذي يستخدمه رجال الإطفاء ومديرو الطوارئ في الولايات المتحدة منذ سبعينيات القرن العشرين ووحّدته لاحقًا FEMA (الوكالة الفيدرالية لإدارة الطوارئ) جزءًا من نظامها الوطني لإدارة الحوادث.

المشاركون:

- **قائد الحادثة (IC)**: يملك الحادثة. يعلنها، ويحدد خطورتها، ويسند الأدوار، ويقرر ما يُجرَّب بعد ذلك، ويعتمد الأفعال الخطرة، ويقرر متى تنتهي. والأهم أن قائد الحادثة لا يصحح ولا يكتب أوامر؛ وإن اضطر إلى ذلك، يسلّم القيادة أولًا.
- **قائد العمليات (أو خبراء الموضوع)**: الأشخاص الذين يحققون ويخففون فعلًا. وفي الحوادث الكبيرة ينسّق قائد العمليات عدة مسارات عمل حتى يتحدث قائد الحادثة إلى شخص واحد، لا عشرة.
- **قائد الاتصالات**: يكتب التحديثات الداخلية، ومنشورات صفحة الحالة، والرسائل إلى الدعم، بإيقاع ثابت، حتى يتوقف أصحاب المصلحة عن سؤال المستجيبين مباشرة.
- **المدوّن**: يحتفظ بسجل موسوم بالوقت للملاحظات، والقرارات، والأفعال. ويصبح هذا الخط الزمني للمراجعة اللاحقة.
- **ضابط الاتصال** (اختياري، للحوادث الكبيرة): ينسّق مع الفرق الأخرى، أو المورّدين، أو العملاء.

والبروتوكول قصير بالقدر نفسه:

1. **أعلن مبكرًا.** يستطيع أي شخص إعلان حادثة؛ فتخفيض درجتها رخيص والبدء متأخرًا مكلف.
2. **سمِّ قائد الحادثة بصوت عالٍ.** عبارة «أنا قائد الحادثة» في القناة تزيل الإبهام.
3. **أسند الأدوار صراحة.** شخص واحد لكل دور؛ وفي الحوادث الصغيرة قد يحمل شخص واحد عدة أدوار، لكن دور قائد الحادثة لا يُجمع أبدًا مع التصحيح العملي.
4. **استخدم تواصلًا واضحًا مغلق الحلقة.** يسند قائد الحادثة مهمة إلى شخص مسمى بمهلة زمنية، ويؤكد ذلك الشخص ويعود بالتقرير.
5. **خفّف أولًا.** استعد الخدمة قبل إيجاد السبب الكامل؛ فالتراجعات والتحويلات عند الإخفاق تتفوق على الإصلاحات الأنيقة في الثالثة فجرًا.
6. **سلّم رسميًا.** حين يتغير قائد الحادثة، يلخص القائد المغادر الحالة، ويعلن القائد الجديد أنه تسلّم القيادة.
7. **أغلق عن قصد.** يعلن قائد الحادثة حل الحادثة ويطلق المراجعة اللاحقة.

## البنية

```mermaid
flowchart TB
    IC[Incident Commander] --> OPS[Operations lead]
    IC --> COMMS[Communications lead]
    IC --> SCRIBE[Scribe]
    IC --> LIAISON[Liaison]
    OPS --> SME1[Database engineer]
    OPS --> SME2[Payments engineer]
    OPS --> SME3[Network engineer]
    COMMS --> STATUS[Status page and support]
    COMMS --> EXEC[Leadership updates]
```

الشجرة بنية تواصل، لا هيكل تنظيمي. فالمدير الذي ينضم إلى المكالمة صاحب مصلحة، يخدمه قائد الاتصالات، لا القائد. ويبلّغ خبراء الموضوع النتائج إلى قائد العمليات، الذي يلخصها لقائد الحادثة. ويسمع المدوّن كل شيء ويكتبه. وتطوي الحوادث الصغيرة الشجرة: يكتب قائد الحادثة التحديثات أيضًا، ويتولى مهندس أو اثنان العمليات. وتوسعها الحوادث الكبيرة بإضافة مسارات عمل تحت العمليات، لكلٍّ منها قائده.

## مثال

تعيش أدوات الحوادث عادةً في روبوت محادثة أو خدمة صغيرة. ويمثّل كود TypeScript هذا القواعد الجوهرية: قائد واحد، وإسناد صريح للأدوار، وسجل مدوّن يغذيه كل فعل، وتذكير حين يتأخر تحديث الحالة، وتسليم رسمي.

```typescript
type Role = "commander" | "operations" | "communications" | "scribe" | "liaison";
type Severity = "SEV1" | "SEV2" | "SEV3";
type Phase = "investigating" | "mitigated" | "resolved";

interface LogEntry {
  at: Date;
  by: string;
  kind: "declared" | "role" | "decision" | "action" | "update" | "handoff" | "phase";
  text: string;
}

export class IncidentError extends Error {}

export class Incident {
  private readonly roles = new Map<Role, string>();
  private readonly log: LogEntry[] = [];
  private phase: Phase = "investigating";
  private lastUpdateAt: Date;

  constructor(
    readonly id: string,
    readonly title: string,
    private severity: Severity,
    declaredBy: string,
    private readonly updateEveryMinutes: Record<Severity, number> = { SEV1: 15, SEV2: 30, SEV3: 60 },
    private readonly now: () => Date = () => new Date(),
  ) {
    this.roles.set("commander", declaredBy);
    this.lastUpdateAt = this.now();
    this.record(declaredBy, "declared", `${severity} declared: ${title}. ${declaredBy} has command.`);
  }

  get commander(): string {
    return this.roles.get("commander")!;
  }

  assign(by: string, role: Exclude<Role, "commander">, person: string): void {
    this.requireCommander(by);
    if (person === this.commander) {
      throw new IncidentError("The commander coordinates; assign hands-on roles to someone else.");
    }
    this.roles.set(role, person);
    this.record(by, "role", `${person} is ${role} lead.`);
  }

  handOff(by: string, to: string, summary: string): void {
    this.requireCommander(by);
    this.record(by, "handoff", `Handing command to ${to}. State: ${summary}`);
    for (const [role, person] of this.roles) if (person === to && role !== "commander") this.roles.delete(role);
    this.roles.set("commander", to);
    this.record(to, "handoff", `${to} has command.`);
  }

  decide(by: string, decision: string): void {
    this.requireCommander(by);
    this.record(by, "decision", decision);
  }

  act(by: string, action: string): void {
    this.record(by, "action", action);
  }

  postUpdate(by: string, text: string): void {
    const allowed = [this.commander, this.roles.get("communications")];
    if (!allowed.includes(by)) throw new IncidentError("Updates go through the communications lead or commander.");
    this.lastUpdateAt = this.now();
    this.record(by, "update", text);
  }

  setPhase(by: string, phase: Phase): void {
    this.requireCommander(by);
    this.phase = phase;
    this.record(by, "phase", `Incident is now ${phase}.`);
  }

  setSeverity(by: string, severity: Severity): void {
    this.requireCommander(by);
    this.severity = severity;
    this.record(by, "decision", `Severity changed to ${severity}.`);
  }

  updateOverdueByMinutes(): number {
    if (this.phase === "resolved") return 0;
    const elapsed = (this.now().getTime() - this.lastUpdateAt.getTime()) / 60_000;
    return Math.max(0, Math.floor(elapsed - this.updateEveryMinutes[this.severity]));
  }

  timeline(): readonly LogEntry[] {
    return this.log;
  }

  private requireCommander(by: string): void {
    if (by !== this.commander) throw new IncidentError(`Only the commander (${this.commander}) can do that.`);
  }

  private record(by: string, kind: LogEntry["kind"], text: string): void {
    this.log.push({ at: this.now(), by, kind, text });
  }
}

// Usage: a payments outage in the small hours
let clock = new Date("2026-05-02T02:40:00Z");
const tick = (minutes: number) => (clock = new Date(clock.getTime() + minutes * 60_000));

const incident = new Incident("INC-3107", "Payments API 5xx errors", "SEV1", "amara", undefined, () => clock);
incident.assign("amara", "operations", "jonas");
incident.assign("amara", "communications", "li");
incident.assign("amara", "scribe", "priya");

incident.act("jonas", "Error rate began at 02:31, same minute as deploy payments-api v412.");
incident.decide("amara", "Roll back payments-api to v411. No other changes until the rollback completes.");
tick(9);
incident.postUpdate("li", "Investigating elevated payment failures. Next update by 03:05.");
tick(12);
incident.act("jonas", "Rollback complete; error rate back under 0.1%.");
incident.setPhase("amara", "mitigated");

tick(20);
if (incident.updateOverdueByMinutes() > 0) console.log("Reminder: stakeholder update is overdue.");

incident.handOff("amara", "sam", "Mitigated by rollback of v412; root cause unknown; monitoring for 30 minutes.");
incident.setPhase("sam", "resolved");
console.table(incident.timeline());
```

يفرض الصنف العادات الأهم: لا يتخذ القرارات ويغيّر المرحلة إلا القائد، ولا يمكن إسناد دور عملي إلى القائد أيضًا، وتمر تحديثات أصحاب المصلحة عبر قناة واحدة بإيقاع يعتمد على الخطورة، والتسليم صريح ومسجّل. وكل شيء ينتهي في خط زمني يستطيع المدوّن وكاتب المراجعة اللاحقة استخدامه مباشرة.

## متى تستخدمه

- أي حادثة ذات أثر على العملاء تحتاج أكثر من مستجيب واحد.
- الحوادث التي تعبر حدود الفرق، حيث لا يملك أحد بشكل طبيعي سلطة على كل المعنيين.
- الحوادث الطويلة التي ستحتاج تسليمات بين النوبات.
- الحوادث الأمنية وأحداث فقدان البيانات، حيث تحمل القرارات وزنًا قانونيًا أو تنظيميًا ويجب تسجيلها.
- الأحداث المخططة عالية المخاطر مثل ترحيل كبير أو [يوم محاكاة](../يوم-المحاكاة/)، تُدار كأنها حوادث حتى تُمارس الأدوار.

## متى لا تستخدمه

- إنذار منفرد يستطيع مهندس واحد حله في دقائق باتباع [دليل التشغيل](../دليل-التشغيل/)؛ فالأدوار الرسمية تضيف مراسم بلا فائدة.
- المشكلات بطيئة الاحتراق مثل التدهور التدريجي في الأداء التي تُعالج أفضل عملًا عاديًا مرتب الأولوية.
- بنية إدارية دائمة. سلطة القيادة تدوم طوال الحادثة وتنتهي حين تُغلق.
- حين لم يُدرَّب أحد. كثيرًا ما يعود قائد حادثة غير مدرَّب تحت الضغط إلى التصحيح؛ تدرّبوا أولًا، ولو بتمارين على الطاولة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمنع صانع قرار واحد واضح الأفعال المتعارضة. | يبعد شخصًا كبيرًا أو مدرّبًا جيدًا عن العمل العملي. |
| يستطيع المستجيبون التركيز لأن دورًا مخصصًا يخدم أصحاب المصلحة. | يضيف عملية مرئية قد تبدو بيروقراطية للحوادث الصغيرة. |
| يتوسع بإضافة طبقات بدلًا من إضافة الفوضى. | يتطلب تدريبًا وممارسة ليعمل تحت ضغط حقيقي. |
| ينتج خطًا زمنيًا دقيقًا للمراجعة اللاحقة أثرًا جانبيًا. | قد يبطئ قائد حادثة ضعيف الاستجابة بربط كل فعل باعتماده. |
| تجعل التسليمات الرسمية الحوادث الطويلة قابلة للنجاة. | قد تتصادم السلطة أثناء الحوادث مع التسلسل الهرمي المعتاد للفريق. |

التوتر المحوري بين الخبرة والتنسيق. أفضل مهندسيك كثيرًا ما يكون أكثرهم رغبة في القيادة ومن تحتاجه أكثر على لوحة المفاتيح. وتحل قيادة الحوادث هذا بجعل التنسيق مهارة متميزة ومحترمة: لا يحتاج قائد الحادثة أن يكون الأكبر أقدمية أو الخبير الأعمق، بل فقط الشخص الحامل للصورة. وعادةً تجد الفرق التي تتبنى النمط أن قائد حادثة هادئًا متمرسًا يقصّر الحوادث أكثر مما يفعل أي خبير منفرد.

## ملاحظات التنفيذ

- **احتفظ بجدول من قادة الحوادث المدرّبين**، منفصل عن جدول مناوبة الهندسة أو فوقه، حتى يتوفر قائد دائمًا للحوادث الكبيرة.
- **عرّف مستويات الخطورة** بمعايير ملموسة مربوطة بالأثر على العملاء أو بـ[هدف مستوى الخدمة](../هدف-مستوى-الخدمة/)، واربط إيقاع التحديثات والأدوار المطلوبة بالخطورة.
- **استخدم قناة واحدة ومكالمة واحدة** لكل حادثة. وتذهب المحادثات الجانبية إلى سلاسل أو قنوات مسارات عمل منفصلة يملكها قائد العمليات.
- **اسأل «هل من اعتراضات قوية؟»** قبل الأفعال الخطرة. إنها طريقة سريعة لإظهار المخاوف دون فتح نقاش.
- **انشر قوائم تحقق الأدوار** حتى يعرف المدوّن أو قائد الاتصالات المعيَّن حديثًا بالضبط ما يفعل.
- **فضّل التخفيفات القابلة للعكس**: التراجعات، ومفاتيح الميزات، والتحويل عند الإخفاق. وسجّل كلًّا منها بطابع زمني حتى يُحكم على أثره.
- **راقب [الإشارات الذهبية](../الإشارات-الذهبية/)** على لوحة مشتركة حتى يستدل الجميع من البيانات نفسها.
- **تمرّن.** أجرِ تمارين على الطاولة وأيام محاكاة بأدوار صريحة؛ فلا ينبغي أن تكون المرة الأولى التي يكون فيها أحدهم قائد حادثة في الثالثة فجرًا.

## استخدامات معروفة

- نظام قيادة الحوادث، الذي طُوّر بعد حرائق الغابات في كاليفورنيا في سبعينيات القرن العشرين، هو المعيار للاستجابة للطوارئ عبر الولايات المتحدة ويُدرَّس عبر دورات FEMA مثل IS-100.
- تصف منظمة SRE في Google بنية قيادة حوادث بأدوار قائد الحادثة، والعمليات، والاتصالات، والتخطيط في *Site Reliability Engineering*، الفصل 14.
- تنشر PagerDuty عملية الاستجابة للحوادث لديها، بما فيها أدوار قائد الحادثة، والمدوّن، وخبير الموضوع، دليلًا مفتوحًا.
- يصف Incident Management Handbook من Atlassian بنية أدوار مشابهة.

## أنماط ذات صلة

- [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/): التعلم الذي يلي؛ ويصبح سجل المدوّن خطها الزمني.
- [دليل التشغيل](../دليل-التشغيل/): يعطي المستجيبين إجراءات معروفة حتى يفوّض قائد الحادثة بثقة.
- [يوم المحاكاة](../يوم-المحاكاة/): يتمرن على الحوادث، بما فيها أدوار القيادة نفسها.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يعرّف الأثر على المستخدم الذي يحدد الخطورة.
- [ميزانية الأخطاء](../ميزانية-الأخطاء/): تساعد في تقرير كم من المخاطرة مقبول أثناء التخفيف وبعده.
- [الإشارات الذهبية](../الإشارات-الذهبية/): الرؤية المشتركة لصحة الخدمة التي يراقبها المستجيبون أثناء الحادثة.
- [المطوّر البطل](../المطوّر-البطل/): النمط المضاد الذي يحل هذا محله، حيث ينسّق شخص واحد ويصلح معًا، وحده.

## المراجع وقراءات إضافية

- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 14، «Managing Incidents». <https://sre.google/sre-book/managing-incidents/>
- Betsy Beyer وNiall Richard Murphy وDavid K. Rensin وKent Kawahara وStephen Thorne (محررون)، *The Site Reliability Workbook*، O'Reilly، 2018، الفصل 9، «Incident Response». <https://sre.google/workbook/incident-response/>
- PagerDuty، توثيق «Incident Response»، بما فيه «Different Roles». <https://docs.pagerduty.com/ops-guides/incident-response-guide/different-roles>
- FEMA، «IS-100.c: Introduction to the Incident Command System»، Emergency Management Institute. <https://training.fema.gov/programs/independent-study/courseoverview.aspx?code=IS-100.c&lang=en>
- Atlassian، Incident Management Handbook. <https://www.atlassian.com/incident-management/handbook>
- Wikipedia، «Incident Command System». <https://en.wikipedia.org/wiki/Incident_Command_System>
- Jesse Robbins وKripa Krishnan وJohn Allspaw وTom Limoncelli، «Resilience Engineering: Learning to Embrace Failure»، ACM Queue، المجلد 10، العدد 9، 2012. <https://queue.acm.org/detail.cfm?id=2371297>
