---
title: الوساطة الكاملة
slug: الوساطة-الكاملة
category: security
kind: pattern
summary: افحص السلطة عند كل وصول إلى كل كائن، بدلًا من الثقة بفحص سابق، أو قرار مخزن مؤقتًا، أو المسار الذي سلكه الطلب.
aliases:
  - الوساطة الكاملة
  - مراقب المراجع
  - فحص الوصول المستدعى دائمًا
  - Complete Mediation
  - Reference Monitor
  - Always-Invoked Access Check
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - نقطة-إنفاذ-السياسات
  - الإعدادات-الافتراضية-الآمنة-عند-الفشل
  - مبدأ-أقل-الامتيازات
  - الدفاع-المتعمق
  - معمارية-انعدام-الثقة
  - حارس-البوابة
  - المعترض
  - اقتصاد-الآلية
---
# الوساطة الكاملة

## ملخص

تتطلب الوساطة الكاملة أن يُفحص كل وصول إلى كل كائن محمي بحثًا عن السلطة لحظة حدوثه. لا يكفي فحص عند تسجيل الدخول، أو عند طرف الشبكة، أو عند بداية جلسة طويلة العمر، لأن الصلاحيات تتغير، والكائنات تتغير، والطلبات تجد أبوابًا جانبية. المبدأ بسيط الصياغة وصعب الحفاظ عليه بشكل مدهش، لأن كل ذاكرة مؤقتة، واختصار، وافتراض «فُحص أصلًا في المنبع» يكسره بهدوء.

## أسماء أخرى

مراقب المراجع (Reference Monitor)، اسم المكوّن الذي ينفذه، من تقرير James P. Anderson عام 1972 لسلاح الجو الأمريكي. ويتطلب مفهوم [مراقب المراجع](https://en.wikipedia.org/wiki/Reference_monitor) أن يكون الفحص مستدعى دائمًا، ومحصنًا ضد العبث، وصغيرًا بما يكفي للتحقق منه. وتسمّيه بعض النصوص فحص الوصول المستدعى دائمًا (always-invoked access check).

## الغرض

ضمان ألا يتجاوز أي مسار إلى كائن محمي فحص الوصول، وأن يعكس كل قرار السلطة الحالية للطالب والحالة الحالية للكائن.

## المشكلة

يبني فريق محررًا تعاونيًا لمسودات العقود. يفتح المستخدمون مستندًا، ويبقي المتصفح اتصال WebSocket مفتوحًا لساعات، يبث التعديلات والتعليقات. ويفحص الخادم الصلاحية مرة واحدة، حين يتصل المقبس: «هل Dana محرر للمسودة 4812؟» إن نعم، يُعلَّم الاتصال موثوقًا ويُطبق كل رسالة عليه.

مع الوقت، تظهر ثلاث فجوات. أولًا، يزيل مدير الحساب Dana من الصفقة بعد انتقالها إلى شركة منافسة. وتواصل علامة التبويب المفتوحة في المتصفح التحرير، لأن لا شيء يفحص مجددًا. ثانيًا، يتيح بروتوكول المقبس لعميل إرسال `{ "documentId": 4977, "op": ... }`، فيوجّه الخادم التعديل إلى أي معرّف مستند تسمّيه الرسالة، بعد أن فحص فقط المستند من عنوان URL للاتصال. وهذا [مرجع مباشر غير آمن لكائن](https://en.wikipedia.org/wiki/Insecure_direct_object_reference). ثالثًا، تقرأ نقطة نهاية تصدير أُضيفت لاحقًا المسودات مباشرة من قاعدة البيانات، لأن «خدمة المحرر تفحص الصلاحيات أصلًا».

كلٌّ من هذه إخفاق للمبدأ نفسه. كتب Saltzer وSchroeder عام 1975 أن كل وصول إلى كل كائن يجب أن يُفحص بحثًا عن السلطة، وخصّا بالذكر خطر تذكّر فحص سابق: حين تتغير السلطة، تتقادم النتيجة المتذكرة. وكان التحكم في الوصول المكسور في قمة قائمة OWASP Top 10 أو قريبًا منها لسنوات، ومعظم تلك العلل ليست فحوصًا خاطئة بل مفقودة.

## السياق والقوى المؤثرة

- **تكلف الفحوص وقتًا.** تضيف إعادة تقييم الصلاحيات عند كل رسالة أو صف كمونًا وحملًا على مخزن السياسات.
- **تتغير السلطة.** يغادر الناس، وتُلغى المشاركات، ويُعاد تصنيف المستندات، وتُسرق الرموز. وتتقادم القرارات المتخذة سابقًا.
- **للأنظمة مسارات كثيرة.** تستطيع مسارات الويب، والمهام الخلفية، وأدوات الإدارة، والتصديرات، وفهارس البحث، والذواكر المؤقتة كلها بلوغ الكائن نفسه.
- **الجلسات طويلة العمر مريحة.** تتجنب WebSockets، وواجهات البث البرمجية، والرموز طويلة العمر المصافحات المتكررة، فتمدّ الوقت بين الفحوص.
- **تأتي المعرّفات من العميل.** قد يسمّي أي معرّف كائن في طلب كائنًا ينبغي ألا يراه المستدعي.
- **تغري الفحوص في المنبع بالثقة.** «صادقت البوابة على هذا أصلًا» صحيح، وليس مثل «يجوز للمستدعي مس هذا الكائن».

## الحل

ضع فحصًا واحدًا مستدعى دائمًا أمام كل كائن محمي، واجعله يقيّم السلطة الحالية للكائن والعملية المحددين عند كل وصول.

عمليًا:

- **توسّط عند الكائن، لا نقطة الدخول.** فوّض «هل يجوز لهذا الفاعل أداء هذا الفعل على هذا الكائن الآن؟» في الكود الذي يمس الكائن، مستخدمًا معرّف الكائن من الطلب، لا من خطوة سابقة.
- **اجعل التجاوز صعبًا.** وجّه كل وصول عبر طبقة وصول بيانات واحدة أو [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/) لا يمكن تخطيها، مثلًا بإعطاء تلك الطبقة وحدها اعتمادات قاعدة البيانات.
- **أعد الفحص على القنوات طويلة العمر.** فوّض كل رسالة، أو حدّ عمر القرار بانتهاء قصير وإشارة إلغاء صريحة.
- **خزّن مؤقتًا بحذر، أو لا تخزّن.** إن خزّنت القرارات مؤقتًا للأداء، فحدّها بالزمن وأبطلها عند تغيرات الصلاحيات. والذاكرة المؤقتة استثناء متعمد ومقيس من الوساطة الكاملة، لا حادث أبدًا.
- **أغلق الفجوة بين الفحص والاستخدام.** افحص السلطة أقرب ما يمكن إلى الاستخدام، وفضّل العمليات التي تفحص وتتصرف ذريًا، متجنبًا سباقات [وقت الفحص إلى وقت الاستخدام](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use).

المشاركون:

- **الفاعل**: المستخدم أو عبء العمل الذي يقدم الطلب.
- **الكائن**: المورد المحمي، مثل مستند، أو سجل، أو ملف، أو طابور.
- **مراقب المراجع**: الفحص المستدعى دائمًا الذي يتوسط كل وصول.
- **مخزن السياسات**: مصدر الحقيقة الحالي للمنح، مع طريقة للإشارة إلى الإلغاءات.
- **ذاكرة القرارات المؤقتة** (اختيارية): ذاكرة مؤقتة محدودة وقابلة للإبطال للقرارات الحديثة.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Edit service
    participant M as Reference monitor
    participant P as Policy store
    participant D as Documents
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M->>P: current grants (or fresh cache entry)
    P-->>M: editor
    M-->>S: allow
    S->>D: apply op to doc 4812
    Note over P,M: owner revokes access
    P-->>M: revocation event: user, doc 4812
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M-->>S: deny
    S-->>C: 403, close channel
```

يمر كل تعديل عبر مراقب المراجع، الذي يستشير المنح الحالية، إما مباشرة أو عبر ذاكرة مؤقتة قصيرة العمر يبطلها مخزن السياسات عند الإلغاء. ويُرفض التعديل الثاني بعد الإلغاء رغم وصوله على الاتصال المفتوح نفسه.

## مثال

ينفذ كود TypeScript أدناه مراقب مراجع بذاكرة قرارات مؤقتة محدودة، وإلغاء برقم الإصدار، وفحوص لكل رسالة لجلسة تحرير طويلة العمر. يأتي معرّف الكائن من كل رسالة، لا من الاتصال أبدًا.

```typescript
type Action = "view" | "comment" | "edit";

interface PolicyStore {
  roleFor(userId: string, documentId: string): Promise<"viewer" | "commenter" | "editor" | null>;
  // Incremented whenever any grant on the document changes.
  aclVersion(documentId: string): Promise<number>;
}

const ALLOWED: Record<"viewer" | "commenter" | "editor", readonly Action[]> = {
  viewer: ["view"],
  commenter: ["view", "comment"],
  editor: ["view", "comment", "edit"],
};

interface CachedDecision { allowed: boolean; aclVersion: number; expiresAt: number }

export class ReferenceMonitor {
  private readonly cache = new Map<string, CachedDecision>();

  constructor(
    private readonly policy: PolicyStore,
    private readonly maxAgeMs = 5_000,
    private readonly now: () => number = Date.now,
  ) {}

  async check(userId: string, documentId: string, action: Action): Promise<boolean> {
    const key = `${userId}|${documentId}|${action}`;
    try {
      const version = await this.policy.aclVersion(documentId); // cheap lookup, always fresh
      const cached = this.cache.get(key);
      if (cached && cached.aclVersion === version && cached.expiresAt > this.now()) return cached.allowed;

      const role = await this.policy.roleFor(userId, documentId);
      const allowed = role !== null && ALLOWED[role].includes(action);
      this.cache.set(key, { allowed, aclVersion: version, expiresAt: this.now() + this.maxAgeMs });
      return allowed;
    } catch {
      return false; // undecidable means deny
    }
  }

  revokeAllFor(userId: string): void {
    for (const key of this.cache.keys()) if (key.startsWith(`${userId}|`)) this.cache.delete(key);
  }
}
```

تفحص جلسة التحرير كل رسالة مقابل المستند الذي تسمّيه الرسالة، وتغلق القناة حين تختفي السلطة.

```typescript
interface EditMessage { type: "edit" | "comment"; documentId: string; payload: unknown }
interface Channel { send(msg: unknown): void; close(code: number, reason: string): void }
interface Documents {
  applyEdit(documentId: string, userId: string, payload: unknown): Promise<void>;
  addComment(documentId: string, userId: string, payload: unknown): Promise<void>;
}

export class EditingSession {
  constructor(
    private readonly userId: string,
    private readonly channel: Channel,
    private readonly monitor: ReferenceMonitor,
    private readonly documents: Documents,
  ) {}

  async onMessage(raw: string): Promise<void> {
    let msg: EditMessage;
    try {
      msg = JSON.parse(raw) as EditMessage;
    } catch {
      this.channel.send({ error: "malformed message" });
      return;
    }
    if ((msg.type !== "edit" && msg.type !== "comment") || typeof msg.documentId !== "string") {
      this.channel.send({ error: "unsupported message" });
      return;
    }

    const action = msg.type === "edit" ? "edit" : "comment";
    // Mediate this access: this user, this document, this action, now.
    if (!(await this.monitor.check(this.userId, msg.documentId, action))) {
      this.channel.send({ error: "forbidden", documentId: msg.documentId });
      this.channel.close(4403, "access revoked or not granted");
      return;
    }

    if (action === "edit") await this.documents.applyEdit(msg.documentId, this.userId, msg.payload);
    else await this.documents.addComment(msg.documentId, this.userId, msg.payload);
  }
}
```

تمر نقطة نهاية التصدير عبر المراقب نفسه بدلًا من قراءة قاعدة البيانات مباشرة:

```typescript
declare const monitor: ReferenceMonitor;
declare function renderPdf(documentId: string): Promise<Uint8Array>;

export async function exportDraft(userId: string, documentId: string): Promise<Uint8Array> {
  if (!(await monitor.check(userId, documentId, "view"))) throw new Error("forbidden");
  return renderPdf(documentId);
}
```

ثلاثة خيارات مهمة. يتضمن مفتاح الذاكرة المؤقتة إصدار قائمة التحكم في الوصول، الذي يُقرأ طازجًا عند كل استدعاء، فيبطل أي تغيير في منح مستند كل قرار مخزن مؤقتًا له فورًا؛ ثم يحد القيد الزمني التقادم مما لا يلتقطه الإصدار. ويأتي معرّف الكائن من كل رسالة، ما يغلق المرجع المباشر غير الآمن للكائن. وتتشارك التصديرات المراقب نفسه، فلا تنشئ إضافة مسار جديد إلى المسودات مكانًا جديدًا يمكن أن تُنسى فيه الفحوص. ولجعل النقطة الأخيرة قابلة للفرض، أعطِ وحدة المستندات وحدها اعتمادات قاعدة البيانات القادرة على قراءة المسودات.

## متى تستخدمه

- أي نظام يمكن أن تتغير فيه الصلاحيات بينما لا تزال جلسة، أو رمز، أو اتصال حيًا.
- الواجهات البرمجية التي تقبل معرّفات كائنات من العملاء، وهي كلها تقريبًا.
- القنوات طويلة العمر: WebSockets، وتدفقات gRPC، والأحداث المرسلة من الخادم، ومستهلكو طوابير الرسائل.
- الأنظمة متعددة المستأجرين، حيث يكشف فحص واحد مفقود بيانات عميل آخر.
- الأنظمة ذات عدة نقاط دخول إلى البيانات نفسها: الويب، والجوال، والدفعات، والإدارة، والتصديرات، والبحث.

## متى لا تستخدمه

- لا تطبق فحوصًا لكل وصول على بيانات عامة عمدًا، مثل صفحات المنتجات المنشورة؛ وتوسّط خطوة النشر بدلًا من ذلك.
- لا تعد الفحص داخل حلقة ضيقة على كائنات رشّحها استعلام ذري واحد بالسلطة أصلًا، مثل استعلام قاعدة بيانات بسياسة أمان على مستوى الصفوف. هنا قاعدة البيانات هي الوسيط.
- لا تعامل بوابة طرفية وساطة كاملة. [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) أو [حارس البوابة](../حارس-البوابة/) لا يفعل سوى مصادقة المستدعين مفيد، لكنه لا يستطيع تقرير الوصول على مستوى الكائن للخدمات خلفه.
- حين تكون كلفة فحص طازج غير مقبولة، لا تتخطه بصمت. استخدم ذاكرة مؤقتة محدودة قابلة للإبطال ووثّق الحد الأقصى للتقادم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تسري الإلغاءات فورًا | عمليات بحث سياسات أكثر، وكمون أكثر، وحمل أكثر على مخزن السياسات |
| يغلق المراجع المباشرة غير الآمنة للكائنات ومسارات الأبواب الجانبية | يتطلب انضباطًا عبر كل مسار إلى البيانات |
| وسيط واحد أسهل تدقيقًا من فحوص مبعثرة | يصبح الوسيط بنية تحتية حرجة للتوفر |
| يقلل الاعتماد على افتراضات المنبع | تعيد الذواكر المؤقتة التقادم وتحتاج إبطالًا دقيقًا |
| يجعل قرارات الوصول قابلة للتسجيل في مكان واحد | تحتاج القنوات طويلة العمر آليات إضافية للتفاعل مع الإلغاء |

التوتر المحوري بين الطزاجة والكلفة. الفحص الذي يستشير مخزن السياسات عند كل وصول صائب دائمًا وبطيء جدًا أحيانًا؛ والقرار المخزن مؤقتًا أو المتذكر سريع وخاطئ أحيانًا. احسم ذلك بجعل الجزء الرخيص طازجًا والجزء المكلف قابلًا للتخزين المؤقت، كما يفعل المثال برقم الإصدار، وبحد التقادم بزمن صلاحية قصير، ودفع الإلغاءات إلى الوسطاء المهمين. قرّر، صراحة ولكل مورد، كم ثانية من السلطة المتقادمة تستطيع تحملها.

## ملاحظات التنفيذ

- **افحص الكائن، لا المسار فقط.** «هل يجوز لمحرر استدعاء نقطة النهاية هذه؟» نصف قرار. و«هل يجوز لهذا المستخدم تحرير هذا المستند؟» القرار كله.
- **مركز، ثم اجعل التجاوز صعبًا.** ضع الوصول في مستودع أو خدمة تملك الاعتمادات. فمراجعة الكود ليست طريقة موثوقة لإبقاء مئة موضع استدعاء أمينة.
- **استخدم قاعدة البيانات وسيطًا حين تستطيع.** تجعل سياسات الأمان على مستوى الصفوف قاعدة البيانات تفحص كل استعلام مقابل المستأجر الحالي، وهذه وساطة كاملة لذلك المسار.
- **انتبه لسباقات نظام الملفات والموارد.** افتح الملف ثم افحص المقبض المفتوح، بدلًا من فحص مسار ثم فتحه.
- **رموز قصيرة مع الإلغاء.** تحد رموز الوصول ذات العمر بالدقائق التقادم، وتغطي مراجعة الرموز أو قوائم الإلغاء الفجوة.
- **ميّز المبدأ عن آلياته.** [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/)، أو [المعترض](../المعترض/)، أو [حارس البوابة](../حارس-البوابة/) هو حيث تنفذ الوساطة. والوساطة الكاملة متطلب أن يغطي هذا الفحص كل وصول.
- **سجّل القرارات.** الوسيط الواحد المكان المثالي لتسجيل من وصل إلى ماذا، ما يغذي [مسار التدقيق](../مسار-التدقيق/).

## استخدامات معروفة

- تتوسط نوى أنظمة التشغيل الوصول إلى الملفات عبر فحوص الصلاحيات عند الفتح، وتعلّق وحدات أمنية كثيرة (وحدات أمن Linux مثل SELinux وAppArmor) كل عملية ذات صلة بالأمن.
- يطبق أمان الصفوف في PostgreSQL السياسات على كل استعلام على جدول، بما فيها الاستعلامات من كود نسي بند `WHERE`.
- يقيّم نظام BeyondCorp من Google ونموذج انعدام الثقة الموصوف في NIST SP 800-207 الوصول لكل طلب بدلًا من الثقة بموقع شبكي.
- تقرن عمليات نشر OAuth 2.0 رموز وصول قصيرة العمر بمراجعة الرموز لحد المدة التي تبقى فيها منحة ملغاة قابلة للاستخدام.

## أنماط ذات صلة

- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): المكوّن الذي يجري الفحص؛ وتقول الوساطة الكاملة إنه يجب أن يكون على كل مسار.
- [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/): ما يفعله الوسيط حين لا يستطيع القرار.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يبقي المنح التي يقيّمها الوسيط صغيرة.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): تطبق الوساطة الكاملة على الوصول الشبكي، بلا داخل موثوق.
- [الدفاع المتعمق](../الدفاع-المتعمق/): يضيف وسطاء مستقلين عند عدة طبقات.
- [حارس البوابة](../حارس-البوابة/) و[المعترض](../المعترض/): آليتان شائعتان لوضع الفحص أمام خدمة.
- [اقتصاد الآلية](../اقتصاد-الآلية/): يبقي الوسيط صغيرًا بما يكفي للتحقق منه، كما يتطلب مفهوم مراقب المراجع.

## المراجع وقراءات إضافية

- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://doi.org/10.1109/PROC.1975.9939>
- James P. Anderson، *Computer Security Technology Planning Study*، ESD-TR-73-51، U.S. Air Force Electronic Systems Division، 1972.
- Scott Rose وOliver Borchert وStu Mitchell وSean Connelly، *Zero Trust Architecture*، NIST Special Publication 800-207، National Institute of Standards and Technology، 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- OWASP، «A01:2021 Broken Access Control»، OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- OWASP، «Authorization Cheat Sheet»، OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE، «CWE-638: Not Using Complete Mediation». <https://cwe.mitre.org/data/definitions/638.html>
- MITRE، «CWE-367: Time-of-check Time-of-use (TOCTOU) Race Condition». <https://cwe.mitre.org/data/definitions/367.html>
- Ross Anderson، *Security Engineering: A Guide to Building Dependable Distributed Systems*، الطبعة الثالثة، Wiley، 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- ويكيبيديا، «Reference monitor». <https://en.wikipedia.org/wiki/Reference_monitor>
