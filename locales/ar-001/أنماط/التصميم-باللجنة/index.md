---
title: التصميم باللجنة
slug: التصميم-باللجنة
category: anti-patterns
kind: anti-pattern
summary: تصميم تشكّله مجموعة كبيرة بلا مالك واحد، فيمتص رغبات كل عضو، ويفقد سلامته المفاهيمية، وينتهي معقدًا، وغير متسق، ومتأخرًا.
aliases:
  - التصميم باللجنة
  - كثرة الطهاة
  - تصميم الجمل
  - Design by Committee
  - Too many cooks
  - Camel design
tags:
  - architecture
  - decision-making
  - governance
  - api-design
related:
  - المعماري-يُنفّذ-أيضًا
  - سجل-القرارات-المعمارية
  - عملية-طلب-التعليقات
  - شلل-التحليل
  - جدال-سقيفة-الدراجات
  - تأثير-النظام-الثاني
  - الطلاء-بالذهب
  - قانون-كونواي
---
# التصميم باللجنة

## ملخص

[التصميم باللجنة](https://en.wikipedia.org/wiki/Design_by_committee) هو ما يحدث حين تصمم مجموعة كبيرة شيئًا معًا ولا يملك أحد سلطة قول لا. يجلب كل مشارك متطلبات، وأرخص طريقة للوصول إلى اتفاق تضمينها كلها. فتكون النتيجة تصميمًا معقدًا، وغير متسق داخليًا، ومليئًا بخيارات موجودة لإرضاء أحدهم لا لخدمة المستخدمين. ويميل أيضًا إلى التأخر، لأن كل اجتماع يعيد فتح قرارات اتُّخذت في الاجتماع السابق.

تقول الدعابة القديمة إن الجمل حصان صممته لجنة. وهذا ظلم للجمال، لكنه دقيق بشأن اللجان. ويدرجه Brown وMalveau وMcCormick وMowbray نمطًا مضادًا معماريًا في *AntiPatterns* (1998)، واصفين تصاميم ومعايير محمّلة فوق طاقتها وبطيئة الإنتاج إلى حد أنها صعبة التنفيذ وصعبة الاستخدام.

## أسماء أخرى

«كثرة الطهاة» (too many cooks) و«تصميم الجمل» (camel design) في الحديث اليومي. ولأعمال المعايير دعاباتها الخاصة عن مواصفات تحتوي الميزة المفضلة لكل مورّد. والإخفاق الكامن فقدان ما يسميه Fred Brooks، في *The Mythical Man-Month*، السلامة المفاهيمية (conceptual integrity): تصميم يعكس مجموعة واحدة متماسكة من الأفكار، حتى إن عنى ذلك ترك بعض الأفكار الجيدة.

ميّزه عن المدخلات ذات الصلة. [جدال سقيفة الدراجات](../جدال-سقيفة-الدراجات/) لجنة تقضي وقتها في توافه تستطيع استيعابها بسهولة؛ والتصميم باللجنة هو أن يكون ناتج اللجنة غير متماسك. و[الطلاء بالذهب](../الطلاء-بالذهب/) فريق يضيف ميزات لم يطلبها أحد؛ والتصميم باللجنة إضافة ميزات طلبها *الجميع*، دون أولوية. و[تأثير النظام الثاني](../تأثير-النظام-الثاني/) ثقة مفرطة لمصمم واحد بعد نجاح أول؛ ونسخة اللجنة لا تحتاج ثقة مفرطة، بل مجرد عجز عن الرفض. و[شلل التحليل](../شلل-التحليل/) كثيرًا ما يكون عرض الجدول الزمني لديناميكيات المجموعة نفسها.

## الأعراض

- **خيارات لكل شيء.** تتكاثر أعلام الإعداد، والأوضاع، والحقول الاختيارية. ويوجد كثير منها لأن صاحب مصلحة واحدًا أصر، وبعضها يناقض بعضًا.
- **أسلوب غير متسق.** تتبع أجزاء مختلفة من الواجهة البرمجية أو المنتج اصطلاحات مختلفة، لأن كلًّا منها صممه فصيل مختلف. فالأخطاء رموز في مكان واستثناءات في آخر؛ والتواريخ نصوص هنا وأزمنة حقبة هناك.
- **لا أحد يستطيع شرح الكل.** اسأل لماذا توجد ميزة فيكون الجواب اسم شخص أو تاريخ اجتماع، لا حاجة مستخدم.
- **اجتماعات تعيد فتح أسئلة محسومة.** يُعاد التقاضي في القرارات حين ينضم عضو جديد أو يعود عضو غائب، لأنه لا سجل قرارات ولا صاحب قرار.
- **تسويات «أرضِ الجميع».** يُتبنى اقتراحان غير متوافقين كلاهما، بمفتاح بينهما.
- **حضور كبير، ومساهمون قليلون.** اجتماعات بخمسة عشر شخصًا يتحدث فيها ثلاثة ويمثل الباقون مصالح. ويشير Brown وآخرون إلى الاجتماعات سيئة الإدارة، بلا جدول أعمال ولا طريقة واضحة للوصول إلى قرار، بوصفها جزءًا كبيرًا من المشكلة.
- **مواصفات أكبر من أن تُنفذ.** تدعم التنفيذات مجموعات فرعية مختلفة، فتعاني قابلية التشغيل البيني، وهي غاية المعيار.

## الأسباب

- **لا مالك تصميم معيّن.** المسؤولية مشتركة، فالسلطة مشتركة، ولا يستطيع شخص واحد تقليص النطاق.
- **السياسة.** تحتاج كل مجموعة أن تُرى مؤثرة في النتيجة. وتضمين ميزتها أرخص من كسب جدال معها.
- **الإجماع قاعدةً للقرار.** حين يُشترط الاتفاق بالإجماع، الطريقة الوحيدة لبلوغه قبول اقتراحات الجميع. وتعالج [IETF](https://en.wikipedia.org/wiki/Internet_Engineering_Task_Force) هذا مباشرة بـ[الإجماع التقريبي](https://en.wikipedia.org/wiki/Rough_consensus) (rough consensus)، حيث يجب معالجة الاعتراضات لكن لا يجب إرضاء كل تفضيل.
- **الخوف من الإقصاء.** استبعاد صاحب مصلحة من مراجعة تصميم يبدو خطرًا، فتشمل كل مراجعة الجميع، وتكبر المجموعة.
- **أولويات غير واضحة.** دون ترتيب متفق عليه للأهداف، لا طريقة مبدئية لرفض طلب.
- **البنية التنظيمية.** بحسب [قانون Conway](https://en.wikipedia.org/wiki/Conway%27s_law)، التصميم الذي تنتجه لجنة من الأقسام يعكس الأقسام: وحدة لكل فصيل، مربوطة بالتسوية.
- **تيسير رديء.** الاجتماعات بلا جدول أعمال، ولا ضابط وقت، ولا محضر تتحول إلى نقاشات مفتوحة النهاية.

## العواقب

- **تعقيد بلا غرض.** يواجه المستخدمون خيارات لا يفهمونها، ويدعم المنفذون تركيبات لم يختبرها أحد.
- **فقدان السلامة المفاهيمية.** يحاجّ Brooks بأن السلامة المفاهيمية أهم خاصية في تصميم النظام، لأنها ما يتيح للمستخدمين والمشرفين التنبؤ بسلوك الأجزاء غير المألوفة. وتصاميم اللجان تفتقر إليها.
- **تسليم متأخر.** يتطلب كل قرار اجتماعًا، ويتطلب كل اجتماع نصابًا.
- **ملكية ضعيفة بعد ذلك.** حين يسوء شيء، ساهم الجميع، فلا أحد مسؤول.
- **تشتت المسؤولية.** في المجموعات الكبيرة، يفترض الأفراد أن غيرهم سيثير المشكلة، وهو أثر اجتماعي معروف بـ[تشتت المسؤولية](https://en.wikipedia.org/wiki/Diffusion_of_responsibility). فتمر عيوب حقيقية من المراجعة لأن كل عضو وثق بالآخرين.
- **انجراف التنفيذ.** المواصفة كبيرة إلى حد أن الفرق تنفذ الأجزاء التي تحتاجها وتتجاهل الباقي، وهو ما ينشئ لهجات بحكم الواقع.

## مثال

صممت أربعة فرق (الجوال، والويب، والتسويق، والامتثال) معًا نوع الطلب لخدمة إشعارات على مستوى الشركة. وأدخل كل فريق ميزاته.

```typescript
export interface SendNotificationRequest {
  userId?: string;
  userIds?: string[];                  // web wanted batching
  segmentQuery?: string;               // marketing wanted segments
  channel?: "email" | "sms" | "push" | "in_app";
  channels?: ("email" | "sms" | "push" | "in_app")[]; // mobile wanted multi-channel
  fallbackChannel?: "email" | "sms";
  template?: string;
  templateId?: number;                 // legacy marketing templates use numbers
  body?: string;
  html?: string;
  markdown?: string;
  priority?: 1 | 2 | 3 | "high" | "normal" | "low";
  sendAt?: string;                     // ISO 8601 date string
  sendAtEpochMs?: number;              // mobile prefers epoch
  respectQuietHours?: boolean;
  ignoreQuietHours?: boolean;          // compliance asked for an override
  trackOpens?: boolean;
  disableTracking?: boolean;           // compliance again
  dedupeWindowSeconds?: number;
  dedupeKey?: string;
  legacyMode?: boolean;                // nobody remembers why
  metadata?: Record<string, unknown>;
}

// The service must now resolve every contradiction at run time.
export function validate(req: SendNotificationRequest): string[] {
  const errors: string[] = [];
  const targets = [req.userId, req.userIds, req.segmentQuery].filter((t) => t !== undefined);
  if (targets.length !== 1) errors.push("Exactly one of userId, userIds, segmentQuery is required");
  if (req.channel && req.channels) errors.push("Use channel or channels, not both");
  if (req.sendAt && req.sendAtEpochMs !== undefined) errors.push("Use sendAt or sendAtEpochMs, not both");
  if (req.respectQuietHours && req.ignoreQuietHours) errors.push("Quiet hours flags conflict");
  if (req.trackOpens && req.disableTracking) errors.push("Tracking flags conflict");
  if ([req.template, req.templateId, req.body, req.html, req.markdown].filter((c) => c !== undefined).length !== 1) {
    errors.push("Exactly one content field is required");
  }
  return errors;
}
```

لكل حقل راعٍ. ومعًا تصنع نوعًا يقبل عددًا مذهلًا من التركيبات غير الصالحة، يجب على الخدمة رفضها وقت التشغيل بأخطاء لا يراها المستدعون إلا في الإنتاج. ثلاث طرق للتعبير عن الأولوية، وطريقتان للتعبير عن الوقت، وعلمان يعنيان الشيء نفسه معكوسًا، و`legacyMode` الذي لا يتذكر أحد معناه. ويستخدم كل فريق مجموعة فرعية مختلفة، فيكون على الخدمة فعليًا دعم أربع لهجات إلى الأبد.

## الحل بعد إعادة الهيكلة

العلاج ليس التوقف عن طلب مدخلات الناس. بل فصل *المدخلات* عن *القرار*: اجمع المتطلبات على نطاق واسع، ثم أعطِ شخصًا واحدًا، أو مجموعة صغيرة جدًا، السلطة والمسؤولية لتشكيل تصميم متماسك. ويوصي Brooks بهذا بالضبط: معماري رئيسي يحمل السلامة المفاهيمية للتصميم وحر في قول لا. ويشدد Brown وآخرون على اجتماعات حسنة الإدارة بأدوار واضحة وعملية قرار صريحة.

عمليًا:

- **سمِّ مالكًا.** شخص واحد يقرر، بعد الاستماع إلى الجميع. ويقدم الآخرون المشورة. ونمط [المعماري يُنفّذ أيضًا](../المعماري-يُنفّذ-أيضًا/) يبقي ذلك الشخص على أرض الواقع في كلفة قراراته.
- **اكتبه وادعُ إلى التعليق.** تعطي [عملية طلب التعليقات](../عملية-طلب-التعليقات/) كل صاحب مصلحة صوتًا كتابيًا، بموعد نهائي، ويسجل المالك كيف عولج كل اعتراض.
- **سجّل القرارات.** يسمّي [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/) من قرر، وما البدائل المدروسة، ولماذا، فتبقى الأسئلة المحسومة محسومة.
- **رتّب الأهداف قبل التصميم.** اتفقوا على ما يُحسّنه التصميم. والطلب الذي لا يخدم هدفًا أعلى يمكن رفضه مبدئيًا، لا سياسيًا.
- **أبقِ الغرفة صغيرة.** مصممان أو ثلاثة يستطيعون حمل فكرة متماسكة؛ وخمسة عشر لا يستطيعون.
- **صمّم للتوسعة بدلًا من التضمين.** أعطِ احتياجات الأقلية نقطة توسعة معرّفة جيدًا بدلًا من علم في الجوهر.

هذا طلب الإشعار بعد أن أعاد مالك واحد صياغته، مستخدمًا الأنواع لاستبعاد التناقضات بدلًا من فحصها وقت التشغيل.

```typescript
type Channel = "email" | "sms" | "push" | "in_app";

export type Audience =
  | { kind: "user"; userId: string }
  | { kind: "users"; userIds: readonly string[] }
  | { kind: "segment"; segmentId: string };

export type Content =
  | { kind: "template"; templateId: string; variables: Readonly<Record<string, string>> }
  | { kind: "text"; subject?: string; body: string };

export interface Delivery {
  channels: readonly [Channel, ...Channel[]];   // tried in order; first success wins
  sendAt?: Date;
  urgency: "normal" | "urgent";                 // urgent bypasses quiet hours; audited
}

export interface SendNotification {
  audience: Audience;
  content: Content;
  delivery: Delivery;
  idempotencyKey: string;
  tracking: "default" | "none";
}

// Team-specific needs go through a narrow, owned extension point.
export interface NotificationExtension {
  name: string;
  beforeSend?(req: SendNotification): SendNotification | Promise<SendNotification>;
}

export class NotificationService {
  constructor(private readonly extensions: readonly NotificationExtension[] = []) {}

  async send(req: SendNotification): Promise<{ accepted: true; key: string }> {
    let current = req;
    for (const ext of this.extensions) {
      current = (await ext.beforeSend?.(current)) ?? current;
    }
    // ...resolve audience, render content, enqueue per channel...
    return { accepted: true, key: current.idempotencyKey };
  }
}

// Usage: compliance's rule is an extension, not two contradictory flags.
const complianceTracking: NotificationExtension = {
  name: "segment-tracking-policy",
  beforeSend: (req) => (req.audience.kind === "segment" ? { ...req, tracking: "none" } : req),
};

const notifications = new NotificationService([complianceTracking]);
await notifications.send({
  audience: { kind: "user", userId: "usr_2231" },
  content: { kind: "template", templateId: "order-shipped", variables: { orderId: "ORD-9912" } },
  delivery: { channels: ["push", "email"], urgency: "normal" },
  idempotencyKey: "order-shipped:ORD-9912",
  tracking: "default",
});
```

ما زالت الحاجة الحقيقية لكل فريق ملباة. يحصل الجوال على قنوات متعددة قائمةَ احتياط مرتبة. ويحصل الويب على الدفعات عبر `users`. ويحصل التسويق على الشرائح بالمعرّف، لا بنص استعلام حر. وتعيش قاعدة الامتثال في امتداد واحد مملوك. وما ذهب هو كل طريقة للتعبير عن الشيء نفسه مرتين، وكل تناقض وُجدت دالة `validate` القديمة لالتقاطه. وتدخل قرارات المالك، بما فيها إسقاط `legacyMode` والأولويات الرقمية، سجلَّ قرارات مع التعليل، فلا يُستأنف الجدال الربع القادم.

## متى تستخدمه

المشاركة الواسعة على طريقة اللجان الخيار الصحيح حين تهم الشرعية والتغطية أكثر من الأناقة:

- **معايير الصناعة ذات المنفذين المتنافسين.** المعيار الذي صممه مورّد واحد وحده قد لا يُتبنى أبدًا. وحتى حينئذ، تمنع عمليات مثل الإجماع التقريبي والمحررين ذوي السلطة الحقيقية اللجنةَ من أن تصبح المصمم.
- **السياسات التي تلزم مجموعات كثيرة.** سياسات الأمان، وقواعد الاحتفاظ بالبيانات، ومعايير البرمجة تحتاج قبول من يجب أن يتبعوها.
- **المراجعات، لا التصاميم.** اللجنة جيدة في إيجاد العيوب في اقتراح. دع لجنة تراجع؛ ودع مالكًا يصمم.
- **القرارات العابرة بلا مالك طبيعي،** مثل صيغة معرّف على مستوى الشركة، حيث كلفة عدم التوافق أعلى من كلفة التسوية.

## متى لا تستخدمه

- **تصميم المنتجات والواجهات البرمجية.** يشعر المستخدمون بعدم الاتساق مباشرة. ومالك واحد مع تشاور واسع ينتج نتيجة أفضل.
- **معمارية نظام واحد.** السلامة المفاهيمية أهم من تغطية كل تفضيل.
- **حين يُعاد فتح القرارات باستمرار.** هذا يشير إلى غياب صاحب قرار؛ عيّن واحدًا بدلًا من عقد اجتماع آخر.
- **حين تكون المجموعة كبيرة.** بعد حفنة من الناس، تتحول نقاشات التصميم إلى تفاوض.
- **القرارات الحرجة زمنيًا.** اللجان بطيئة بطبيعة تكوينها.

## أنماط ذات صلة

- [المعماري يُنفّذ أيضًا](../المعماري-يُنفّذ-أيضًا/): يبقي مالك التصميم قريبًا من عواقب خياراته.
- [عملية طلب التعليقات](../عملية-طلب-التعليقات/): مدخلات مكتوبة منظمة من أناس كثيرين، بصاحب قرار واحد.
- [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/): يجعل القرارات وأصحابها صريحين، فتبقى متخذة.
- [شلل التحليل](../شلل-التحليل/): عاقبة الجدول الزمني حين لا تستطيع لجنة التقارب.
- [جدال سقيفة الدراجات](../جدال-سقيفة-الدراجات/): انجراف انتباه اللجنة إلى التوافه.
- [تأثير النظام الثاني](../تأثير-النظام-الثاني/): طريق مختلف إلى التصميم المحمّل نفسه.
- [الطلاء بالذهب](../الطلاء-بالذهب/): إضافة ميزات غير مطلوبة، حيث تضيف اللجنة كل ميزة مطلوبة.
- [قانون كونواي](../قانون-كونواي/): لماذا تعكس تصاميم اللجان بنية اللجنة.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. «Skip» McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. مدخل Design by Committee الأصلي.
- Frederick P. Brooks Jr.، *The Mythical Man-Month: Essays on Software Engineering*، طبعة الذكرى السنوية، Addison-Wesley، 1995. فصول عن الأرستقراطية، والديمقراطية، وتصميم النظام، وعن السلامة المفاهيمية.
- Frederick P. Brooks Jr.، *The Design of Design: Essays from a Computer Scientist*، Addison-Wesley، 2010. يحاجّ لصالح مصمم رئيسي ويناقش التعاون في التصميم.
- Pete Resnick، RFC 7282، «On Consensus and Humming in the IETF»، 2014. <https://www.rfc-editor.org/rfc/rfc7282>
- Michael Nygard، «Documenting Architecture Decisions»، Cognitect، 2011. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Martin Fowler، «Who Needs an Architect?»، *IEEE Software*، 2003. <https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Martin Fowler، «ConwaysLaw»، martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia، «Design by committee». <https://en.wikipedia.org/wiki/Design_by_committee>
- Wikipedia، «Law of triviality». <https://en.wikipedia.org/wiki/Law_of_triviality>
