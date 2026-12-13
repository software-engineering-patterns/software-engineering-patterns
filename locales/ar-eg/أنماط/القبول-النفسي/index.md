---
title: القبول النفسي
slug: القبول-النفسي
category: security
kind: pattern
summary: صمّم آليات الأمن بحيث يكون المسار الآمن هو السهل والطبيعي ويطابق طريقة تفكير الناس أصلًا فيما يريدون حمايته.
aliases:
  - القبول النفسي
  - الأمن القابل للاستخدام
  - سهولة الاستخدام الآمن
  - Psychological Acceptability
  - Usable security
  - Ease of safe use
tags:
  - saltzer-schroeder
  - usability
  - human-factors
  - ux
related:
  - آمن-افتراضيًا
  - الإعدادات-الافتراضية-الآمنة-عند-الفشل
  - المصادقة-متعددة-العوامل
  - تسجيل-الدخول-الموحد
  - اقتصاد-الآلية
  - مبدأ-أقل-الامتيازات
  - فصل-الامتيازات
---
# القبول النفسي

## ملخص

يقول القبول النفسي إن آلية الحماية لا تعمل إلا إن استخدمها الناس بشكل صحيح، وروتيني، ودون جهد بطولي. صمّم الواجهة بحيث يكون الخيار الآمن هو السهل، وعبّر عن الضوابط بالمصطلحات التي يفكر بها الناس أصلًا، وأنفق الاحتكاك فقط حيث يبرره الخطر. والآلية التي يلتف حولها المستخدمون لا توفر أي حماية على الإطلاق، مهما بدت قوية على الورق.

## أسماء أخرى

الأمن القابل للاستخدام (Usable security)، وسهولة الاستخدام الآمن (ease of safe use). ويُسمى المجال البحثي الذي نما من هذا المبدأ [الأمن القابل للاستخدام](https://en.wikipedia.org/wiki/Usable_security).

## الغرض

جعل آلية الحماية تلائم الناس الذين يستخدمونها، حتى يكون الاستخدام الصحيح مسار أقل مقاومة وتصبح الأخطاء الناتجة عن الارتباك أو الإرهاق نادرة.

## المشكلة

صاغ Saltzer وSchroeder المبدأ عام 1975: «من الضروري أن تُصمم الواجهة البشرية لسهولة الاستخدام، حتى يطبق المستخدمون آليات الحماية بشكل صحيح روتينيًا وتلقائيًا». وأضافا نقطة ثانية كثيرًا ما تُنسى: «بقدر ما تطابق الصورة الذهنية للمستخدم عن أهداف حمايته الآليات التي يجب أن يستخدمها، ستُقلَّل الأخطاء».

تأمّل ميزة مشاركة المستندات في ويكي داخلي لشركة. كشف المهندسون نموذج التحكم في الوصول الحقيقي مباشرة: حوار بحقل للطرف ومربعات اختيار لـ`read` و`write` و`comment` و`share` و`inherit`، إضافة إلى مفتاح «رابط عام» منفصل في تبويب آخر. يريد مدير منتج السماح لثلاثة زملاء بالتعليق على توقعات ربع سنوية. ليس متأكدًا هل يتضمن `comment` القراءة `read`، فيعلّم كل شيء. ولتجنب رسالة «لا أستطيع فتحه» ليلة الجمعة، يفعّل الرابط العام أيضًا. والتوقعات الآن قابلة للتحرير وإعادة المشاركة من أي أحد يرى الرابط، الذي ينتهي ملصوقًا في تذكرة دعم لدى بائع.

لم يكن أحد في هذه القصة مهملًا بالمعنى المعتاد. طلبت الآلية من الناس ترجمة «دع هؤلاء الثلاثة يعلّقون» إلى لغة مواصفات لا تطابق هدفهم، وبدت كلفة الخطأ القليل في الاتجاه المقيِّد (زميل منزعج) أكبر من كلفة الخطأ في الاتجاه المتساهل (انكشاف غير مرئي). وتنبأ Saltzer وSchroeder بهذا بالضبط: «إن اضطر المستخدم إلى ترجمة صورته عن احتياجات حمايته إلى لغة مواصفات مختلفة جذريًا، فسيخطئ».

## السياق والقوى المؤثرة

- **للناس أهداف غير الأمن.** يريدون إنهاء عملهم. والأمن الذي يحجب العمل يُتجاوز: كلمات مرور على أوراق لاصقة، وحسابات مشتركة، وتحذيرات معطلة.
- **يتصرف المستخدمون وفق نماذج ذهنية، لا آليات.** يفكر الناس بمصطلحات «فريقي»، و«هذا المستند»، و«لأسبوع»، لا بالأطراف، وبتات الصلاحيات، والوراثة.
- **الاحتكاك ميزانية.** تنفق كل مطالبة، وتحذير، وتأكيد انتباهًا. أنفقه في كل مكان فينفد، وهذا [إرهاق الإنذارات](https://en.wikipedia.org/wiki/Alarm_fatigue) مطبقًا على البرمجيات.
- **الأخطاء غير متماثلة في الإدراك.** يسبب الإعداد المقيِّد جدًا شكوى مرئية اليوم؛ ويسبب المتساهل جدًا خطرًا غير مرئي قد لا يظهر أبدًا.
- **لا تزال ضوابط الخبراء مهمة.** يحتاج المسؤولون إعدادات دقيقة قابلة للتدقيق. وإخفاؤها كليًا يجعل النظام أقل أمانًا للناس الذين يشغّلونه.
- **قد تتوافق القوة وقابلية الاستخدام.** مفاتيح المرور أقوى وأسهل من كلمات المرور معًا؛ فالمفاضلة ليست دائمًا مقايضة.

## الحل

عامل الإنسان جزءًا من نظام الحماية وصمّم من أجله. أربع خطوات تؤدي معظم العمل.

1. **نمذج النوايا، لا الآليات.** قدّم الخيارات بمفردات المستخدم («الناس في Acme يستطيعون العرض») وترجمها إلى مدخلات التحكم في الوصول الأساسية في كود تستطيع مراجعته واختباره.
2. **اجعل المسار الآمن الافتراضي والأقصر.** ينبغي أن تقود أقل النقرات إلى نتيجة آمنة. الخيارات الأخطر موجودة، لكنها تتطلب فعلًا متعمدًا. وهذا يتداخل مع [آمن افتراضيًا](../آمن-افتراضيًا/)، المتعلق بالضبط المشحون؛ والقبول النفسي متعلق بكل تفاعل بعد ذلك.
3. **أظهر العواقب بلغة بسيطة قبل حدوثها.** معاينة من جملة واحدة («يستطيع أي شخص لديه الرابط تحرير هذا حتى تطفئه») تلتقط أخطاء أكثر من أي عدد من مربعات الاختيار.
4. **درّج الاحتكاك حسب الخطر.** لا مطالبة للأفعال منخفضة الخطر، وتأكيد للمتوسطة، وخطوة متعمدة (إعادة كتابة اسم، أو عامل ثانٍ طازج) للأفعال الخطرة وصعبة التراجع.

المشاركون:

- **المستخدم**: شخص بهدف ونموذج ذهني لما يريد حمايته.
- **نموذج النوايا**: المفردات التي تقدمها الواجهة، مختارة لتطابق النموذج الذهني للمستخدم.
- **المترجم**: كود يربط نية بالآلية الدقيقة (مدخلات التحكم في الوصول، ونطاقات الرموز، وقواعد الجدار الناري).
- **معاينة العواقب**: وصف بلغة بسيطة مولّد من النية نفسها، فيكون ما يقرؤه المستخدمون هو ما يفعله النظام.
- **سياسة الاحتكاك**: تقرر مقدار التأكيد الذي يحتاجه فعل بحسب خطره.

## البنية

```mermaid
flowchart LR
    U[User goal] --> I[Intent model]
    I --> P[Consequence preview]
    I --> F[Friction policy]
    F -->|none, confirm, or retype| C[Commit]
    P --> U
    C --> T[Translator]
    T --> A[(Access-control entries)]
```

يعبّر المستخدم عن هدف عبر نموذج النوايا. ويعرض النظام معاينة مشتقة من تلك النية ويطلب تأكيدًا بنسبة الخطر. وعندها فقط ينتج المترجم مدخلات التحكم في الوصول منخفضة المستوى. ولأن المعاينة والترجمة تأتيان من كائن النية نفسه، لا يمكن أن تنحرف الجملة التي يقرؤها المستخدم عما يفرضه النظام.

## مثال

تستبدل خدمة المشاركة هذه حوار بتات الصلاحيات بالنوايا. وجملة المعاينة، ومستوى الاحتكاك، وقائمة التحكم في الوصول كلها مشتقة من قيمة واحدة.

```typescript
type Audience =
  | { kind: "people"; emails: readonly string[] }
  | { kind: "organization"; domain: string }
  | { kind: "anyone-with-link" };

type Access = "view" | "comment" | "edit";
type Sensitivity = "public" | "internal" | "confidential";

export interface ShareIntent {
  documentId: string;
  documentTitle: string;
  audience: Audience;
  access: Access;
  expiresInDays: number | null;
}

type Permission = "read" | "comment" | "write";

interface AclEntry {
  principal: string;
  permissions: readonly Permission[];
  expiresAt: Date | null;
}

const PERMISSIONS: Record<Access, readonly Permission[]> = {
  view: ["read"],
  comment: ["read", "comment"],
  edit: ["read", "comment", "write"],
};

const ACCESS_VERB: Record<Access, string> = { view: "view", comment: "view and comment on", edit: "edit" };

export function toAcl(intent: ShareIntent, now: Date): AclEntry[] {
  const expiresAt = intent.expiresInDays === null ? null : new Date(now.getTime() + intent.expiresInDays * 86_400_000);
  const permissions = PERMISSIONS[intent.access]; // never grants "share": re-sharing is an owner decision
  switch (intent.audience.kind) {
    case "people":
      return intent.audience.emails.map((email) => ({ principal: `user:${email.toLowerCase()}`, permissions, expiresAt }));
    case "organization":
      return [{ principal: `domain:${intent.audience.domain}`, permissions, expiresAt }];
    case "anyone-with-link":
      return [{ principal: "link:bearer", permissions, expiresAt }];
  }
}

export function describe(intent: ShareIntent, now: Date): string {
  const who =
    intent.audience.kind === "people"
      ? intent.audience.emails.length === 1
        ? intent.audience.emails[0]
        : `${intent.audience.emails.length} people you named`
      : intent.audience.kind === "organization"
        ? `Anyone signed in with an @${intent.audience.domain} account`
        : "Anyone who has the link, including people outside your company,";
  const until =
    intent.expiresInDays === null
      ? "until you turn it off"
      : `until ${new Date(now.getTime() + intent.expiresInDays * 86_400_000).toDateString()}`;
  return `${who} can ${ACCESS_VERB[intent.access]} "${intent.documentTitle}" ${until}.`;
}

export type Friction =
  | { kind: "none" }
  | { kind: "confirm"; message: string }
  | { kind: "retype-title"; message: string };

export function frictionFor(intent: ShareIntent, sensitivity: Sensitivity): Friction {
  const external = intent.audience.kind === "anyone-with-link";
  if (sensitivity === "confidential" && external) {
    return { kind: "retype-title", message: "This document is confidential. Type its title to share it outside the company." };
  }
  if (external && (intent.access === "edit" || intent.expiresInDays === null)) {
    return { kind: "confirm", message: "Anyone with this link will have access. Share anyway?" };
  }
  return { kind: "none" }; // sharing with named colleagues needs no ceremony
}
```

تستخدم الخدمة تلك المساعدات للمعاينة أولًا والالتزام ثانيًا. ويعمل فحص التأكيد على الخادم، فلا يستطيع عميل تخطيه.

```typescript
interface DocumentStore {
  sensitivityOf(documentId: string): Promise<Sensitivity>;
  replaceAcl(documentId: string, entries: AclEntry[]): Promise<void>;
}

declare const documents: DocumentStore;

export async function previewShare(intent: ShareIntent) {
  const now = new Date();
  const sensitivity = await documents.sensitivityOf(intent.documentId);
  return { sentence: describe(intent, now), friction: frictionFor(intent, sensitivity) };
}

export async function commitShare(intent: ShareIntent, confirmation: { confirmed: boolean; typedTitle?: string }): Promise<void> {
  const friction = frictionFor(intent, await documents.sensitivityOf(intent.documentId));
  if (friction.kind === "confirm" && !confirmation.confirmed) throw new Error("Confirmation required.");
  if (friction.kind === "retype-title" && confirmation.typedTitle?.trim() !== intent.documentTitle) {
    throw new Error("The title you typed does not match.");
  }
  await documents.replaceAcl(intent.documentId, toAcl(intent, new Date()));
}

// The dialog opens with the safe, common choice already selected.
export function defaultIntent(documentId: string, documentTitle: string, colleagues: string[]): ShareIntent {
  return { documentId, documentTitle, audience: { kind: "people", emails: colleagues }, access: "comment", expiresInDays: null };
}
```

بهذا التصميم، يختار مدير المنتج ثلاثة أسماء و«يستطيع التعليق»، فيرى «3 people you named can view and comment on "Q3 forecast" until you turn it off.»، وينقر مشاركة دون أي مطالبة على الإطلاق. والتركيبة النادرة الخطرة وحدها (مستند سري مفتوح لأي أحد لديه الرابط) تكلف جهدًا حقيقيًا، وذلك الجهد من النوع الذي يجعل الناس يتوقفون ويقرؤون.

## متى تستخدمه

- لأي ضابط أمني يضبطه المستخدمون العاديون أو يتفاعلون معه: المشاركة، والصلاحيات، والمصادقة، وإعدادات الخصوصية، والتحذيرات.
- لوحدات التحكم الإدارية حيث يضبط المشغّلون السياسات تحت ضغط الوقت.
- لواجهات الأمن البرمجية الموجهة للمطورين، حيث «المستخدم» مبرمج يختار بين دالة آمنة وأخرى غير آمنة.
- للأماكن التي ترى فيها حلولًا التفافية: كلمات مرور مشتركة، وفحوص معطلة، وقواعد «اسمح للكل» شاملة. فهي دليل على أن الآلية غير مقبولة لمستخدميها.

## متى لا تستخدمه

- ذريعةً لإزالة ضوابط تحمي أطرافًا ثالثة. جعل فعل خطر مريحًا لمستخدم واحد قد يكون غير مقبول لكل من سواه.
- حيث يتطلب التنظيم أو السلامة إجراءً محددًا متعمدًا، مثل طلب تغيير موقع. اجعل الإجراء واضحًا، لكن لا تخفه.
- ذريعةً لتبسيط الدقة التي يحتاجها المسؤولون الخبراء وإزالتها. قدّم لهم عرضًا متقدمًا بدلًا من ذلك.
- حين تكون «قابلية الاستخدام» غطاءً لتخطي ضابط كليًا. يطلب المبدأ حماية قابلة للاستخدام، لا حماية أقل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستخدم الناس الآلية بشكل صحيح بدلًا من تجاوزها | تخفي نماذج النوايا تفاصيل يريدها بعض المستخدمين |
| أخطاء ضبط ومنح مفرطة الاتساع أقل | ترجمة النوايا إلى آليات كود إضافي للاختبار |
| تبقى التحذيرات ذات معنى لأنها نادرة | يتطلب بحث مستخدمين، لا هندسة فقط |
| تلتقط المعاينات بلغة بسيطة الأخطاء قبل شحنها | قد تضلل المفردات المبسطة إن كانت الترجمة خاطئة |
| كثيرًا ما يحسّن الأمن والإنتاجية معًا | يحتاج الاحتكاك المتناسب مفهومًا موثوقًا للخطر |

التوتر المحوري بين التحكم والفهم. الآلية التي تكشف كل مقبض دقيقة ومعبّرة، وسيسيء المستخدمون ضبطها. والآلية التي تقدم بضعة خيارات على مستوى النية سهلة الاستخدام الصحيح، ولا تستطيع التعبير عن كل سياسة. احسم ذلك بجعل النوايا الشائعة الآمنة بلا جهد، والإبقاء على مسار خبراء للحالات النادرة، وتوليد معاينة المستخدم والسياسة المفروضة كلتيهما من المصدر نفسه حتى لا تختلفا.

## ملاحظات التنفيذ

- **اختبر مع مستخدمين حقيقيين.** وجدت دراسة Whitten وTygar لـPGP 5.0 أن معظم المشاركين لم يستطيعوا توقيع رسالة وتشفيرها بشكل صحيح خلال 90 دقيقة، رغم أن الواجهة بدت جيدة بالمعايير المعتادة. لن تجد هذه الإخفاقات بقراءة كودك.
- **فضّل الآليات التي تزيل القرارات.** تزيل مفاتيح المرور، و[تسجيل الدخول الموحد](../تسجيل-الدخول-الموحد/)، والتجديد التلقائي للشهادات فئات كاملة من أخطاء المستخدم بدلًا من مطالبة المستخدمين بتجنبها.
- **تقاعد السياسات التي تدرّب على عادات سيئة.** تدفع التغييرات الدورية الإجبارية لكلمات المرور وقواعد التركيب المعقدة الناس نحو أنماط متوقعة؛ وتنصح NIST SP 800-63B بعدم كليهما.
- **اجعل التحذيرات محددة وقابلة للتنفيذ.** «يمنح هذا الرابط أي أحد خارج Acme وصول تحرير» يعمل أفضل من «هل أنت متأكد؟».
- **عُدّ المطالبات.** تتبّع كم مرة يظهر كل تأكيد وكم مرة يقبله المستخدمون. المطالبة المقبولة 99.9% من الوقت على الأرجح ضجيج.
- **طبّقه على المطورين أيضًا.** سمِّ الواجهات البرمجية غير الآمنة بحيث تبدو غير آمنة، واجعل الواجهة الآمنة الأقصر، كما في [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/) و[آمن افتراضيًا](../آمن-افتراضيًا/).

## استخدامات معروفة

- تستبدل مفاتيح المرور، المبنية على معياري FIDO2 وWebAuthn والمدعومة من كبار بائعي أنظمة التشغيل، كلمات المرور بإيماءة فتح الجهاز التي تقاوم التصيد أيضًا.
- جعلت خدمة Let's Encrypt وبروتوكول ACME الحصول على شهادات TLS وتجديدها تلقائيًا، ما أزال مهمة يدوية معرضة للخطأ وساعد على جعل HTTPS القاعدة.
- أعاد فريق Google Chrome تصميم تحذيرات الشهادات بعد قياس استجابة المستخدمين، مبلغًا عن تحسينات كبيرة في مدى التفات المستخدمين إليها (Felt وآخرون، CHI 2015).
- تتطلب منصات استضافة كود كثيرة كتابة اسم المستودع قبل حذفه، وهذا احتكاك متناسب لفعل لا رجعة فيه.
- نقلت NIST SP 800-63B إرشادات كلمات المرور بعيدًا عن قواعد التركيب والتغييرات الدورية، مستشهدة ببحوث قابلية الاستخدام.

## أنماط ذات صلة

- [آمن افتراضيًا](../آمن-افتراضيًا/): يجعل الضبط الأولي آمنًا؛ ويبقي القبول النفسي كل تفاعل لاحق آمنًا وسهلًا.
- [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/): ترفض الوصول ما لم يُمنح، فيكون إغفال المستخدم المرتبك آمنًا.
- [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/): مصادقة أقوى يعتمد تبنيها بشدة على مدى لطف استخدامها.
- [تسجيل الدخول الموحد](../تسجيل-الدخول-الموحد/): يقلل إرهاق كلمات المرور، وهو إخفاق كلاسيكي في القبول النفسي.
- [اقتصاد الآلية](../اقتصاد-الآلية/): الآلية الأبسط أسهل فهمًا للمستخدمين وأسهل فحصًا للمراجعين.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): تجعل المشاركة القائمة على النوايا المنح الضيقة بسهولة الواسعة.
- [فصل الامتيازات](../فصل-الامتيازات/): يجب أن تكون تدفقات الموافقة سهلة الاستخدام بعناية، وإلا تحللت إلى أختام شكلية.

## المراجع وقراءات إضافية

- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Alma Whitten وJ. D. Tygar، «Why Johnny Can't Encrypt: A Usability Evaluation of PGP 5.0»، 8th USENIX Security Symposium، 1999. <https://www.usenix.org/conference/8th-usenix-security-symposium/why-johnny-cant-encrypt-usability-evaluation-pgp-50>
- Anne Adams وMartina Angela Sasse، «Users Are Not the Enemy»، *Communications of the ACM*، المجلد 42، العدد 12، 1999.
- Cormac Herley، «So Long, and No Thanks for the Externalities: The Rational Rejection of Security Advice by Users»، New Security Paradigms Workshop، 2009.
- Lorrie Faith Cranor وSimson Garfinkel (محرران)، *Security and Usability: Designing Secure Systems That People Can Use*، O'Reilly، 2005.
- Adrienne Porter Felt وآخرون، «Improving SSL Warnings: Comprehension and Adherence»، ACM CHI Conference on Human Factors in Computing Systems، 2015.
- NIST، *Digital Identity Guidelines: Authentication and Authenticator Management*، Special Publication 800-63B. <https://pages.nist.gov/800-63-4/sp800-63b.html>
- ويكيبيديا، «Usable security». <https://en.wikipedia.org/wiki/Usable_security>
- ويكيبيديا، «Saltzer and Schroeder's design principles». <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
