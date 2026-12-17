---
title: التحكم في الوصول القائم على العلاقات
slug: التحكم-في-الوصول-القائم-على-العلاقات
category: security
kind: pattern
summary: قرّر الوصول بتتبع العلاقات بين المستخدمين والكائنات في رسم بياني، مثل «مالك»، أو «عضو في»، أو «المجلد الأب لـ».
aliases:
  - التحكم في الوصول القائم على العلاقات
  - التفويض على طريقة Zanzibar
  - Relationship-Based Access Control
  - ReBAC
  - Zanzibar-style authorization
tags:
  - authorization
  - access-control
  - graph
  - collaboration
related:
  - التحكم-في-الوصول-القائم-على-الأدوار
  - التحكم-في-الوصول-القائم-على-السمات
  - نقطة-إنفاذ-السياسات
  - الأمان-القائم-على-القدرات
  - تعدد-المستأجرين
  - العرض-المجسّد
  - مبدأ-أقل-الامتيازات
---
# التحكم في الوصول القائم على العلاقات

## ملخص

يخزن التحكم في الوصول القائم على العلاقات (ReBAC) حقائق بصيغة «للفاعل علاقة بالكائن» (Alice محرر لخطة الربع الثالث، وخطة الربع الثالث في مجلد Finance، وBob عضو في فريق Finance) ويقرر طلبًا بالسؤال هل يربط مسار من العلاقات المستخدم بالمورد. وتُعلن القواعد حول كيف تستلزم العلاقات بعضها («المحررون مشاهدون أيضًا»، «مشاهدو مجلد مشاهدون لمستنداته») مرة واحدة في مخطط. وجعل نظام Zanzibar من Google النموذج سائدًا في المنتجات التعاونية الكبيرة.

## أسماء أخرى

ReBAC، والتفويض على طريقة Zanzibar (Zanzibar-style authorization)، والتفويض الدقيق (مصطلح تسويقي واسع يغطي ABAC أيضًا). واقترحت Carrie Gates مصطلح «التحكم في الوصول القائم على العلاقات» عام 2007 للشبكات الاجتماعية، حيث يتبع الوصول الصداقة والروابط المشابهة.

## الغرض

تمثيل الصلاحيات بالطريقة التي تمنحها بها البرمجيات التعاونية فعلًا، عبر الملكية، والمشاركة، وعضوية المجموعات، والاحتواء، حتى تستطيع خدمة واحدة متسقة الإجابة عن «هل يستطيع هذا المستخدم فعل هذا بهذا الكائن؟» لمليارات الكائنات.

## المشكلة

تبني منتج تعاون على المستندات. القواعد التي يتوقعها المستخدمون:

- منشئ المستند يملكه. ويستطيع المالكون التحرير والمشاركة.
- يستطيع أي أحد شورك معه مستند بصفة محرر التحرير؛ وبصفة مشاهد العرض.
- تعيش المستندات في مجلدات. ويستطيع أي أحد يستطيع عرض مجلد عرض كل ما بداخله، على أي عمق.
- يمكن مشاركة المستندات مع فريق. وتحتوي الفرق مستخدمين وفرقًا أخرى.
- يستطيع مسؤولو المؤسسة عرض كل شيء في مؤسستهم.

تجرب [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/): الأدوار عامة («editor») لكن هذه الصلاحيات لكل كائن. وسرعان ما تعني الأدوار لكل كائن دورًا لكل مستند. وتجرب قوائم التحكم في الوصول على كل مستند: حينها يعني نقل مجلد إعادة كتابة قوائم عشرة آلاف سليل، وتعني إضافة Bob إلى فريق Finance تحديث كل مستند شورك مع Finance. وتجرب [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/): تتحول سياسة مثل «المستخدم في أي فريق موجود في قائمة مشاركة أي مجلد سلف» إلى استعلامات تعاودية مدفونة في كود التطبيق، مكررة عبر تطبيق الويب، ومفهرس البحث، والواجهة البرمجية للجوال، لكلٍّ منها علل مختلفة قليلًا.

الصلاحيات رسم بياني. وتحتاج نموذجًا يخزن الرسم البياني ويجيب عن أسئلة قابلية الوصول فيه.

## السياق والقوى المؤثرة

- **تُلحق الصلاحيات بكائنات منفردة،** وقد يكون منها مليارات.
- **الوراثة عبر الاحتواء.** تمرر المجلدات، والمشاريع، والمؤسسات الصلاحيات إلى ما تحتويه.
- **تتداخل المجموعات.** تحتوي الفرق فرقًا، ويجب أن تتبع المشاركة مع فريق تغيرات العضوية فورًا.
- **تحتاج خدمات كثيرة الإجابة نفسها.** يحتاج المحرر، وفهرس البحث، والإشعارات، والتصديرات، والواجهة البرمجية العامة كلها قرارات متسقة.
- **الكمون.** قد تحتاج صفحة عشرات الفحوص؛ ويجب أن يستغرق كلٌّ منها أجزاء من الثانية.
- **الاتساق.** إن أزالت Alice الشخص Bob من مستند ثم أضافت فقرة سرية، يجب ألا يرى Bob الفقرة. وتسمّي ورقة Zanzibar هذا مشكلة «العدو الجديد».
- **السرد.** يريد المستخدمون «كل المستندات المشاركة معي»، وهو الاتجاه العكسي للفحص.

## الحل

نمذج بيانات التفويض **صفوف علاقات** `object#relation@subject`، حيث الفاعل إما مستخدم أو **مجموعة مستخدمين** مثل `team:finance#member` (كل أعضاء فريق Finance). وأعلن **مخططًا** (ضبط فضاء الأسماء) يقول، لكل نوع كائن، أي العلاقات توجد وكيف تُحسب الصلاحيات منها:

- **العلاقات المباشرة**: `doc:q3-plan#editor@user:alice`.
- **العلاقات المحسوبة**: يتضمن `viewer` كل من هو `editor`.
- **من الصف إلى مجموعة المستخدمين (الوراثة)**: يتضمن `viewer` لمستند `viewer`ي مجلده `parent`.
- **عمليات المجموعات**: الاتحاد، وفي بعض الأنظمة التقاطع والاستبعاد («المشاهدون عدا المستخدمين المحجوبين»).

**الفحص** [اجتياز رسم بياني](https://en.wikipedia.org/wiki/Graph_traversal): هل يقود أي مسار من المورد والصلاحية إلى المستخدم؟ ويمشي استعلام **السرد** أو **التوسيع** في الرسم البياني بالاتجاه الآخر.

المشاركون:

- **مخزن الصفوف**: يحفظ صفوف العلاقات، مع الإصدارات أو الطوابع الزمنية للاتساق.
- **المخطط**: القواعد التي تحوّل العلاقات إلى صلاحيات.
- **محرك الفحص**: يقيّم المخطط على الصفوف، مع التخزين المؤقت وحدود العمق.
- **الكتّاب**: كود التطبيق الذي يسجل العلاقات حين يشارك المستخدمون، أو ينقلون، أو ينضمون، أو يغادرون.
- **[نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/)**: تستدعي الفحص قبل كل عملية.

## البنية

```mermaid
flowchart LR
    alice((user:alice)) -- member --> fin[team:finance]
    bob((user:bob)) -- editor --> doc[doc:q3-plan]
    fin -- "viewer (via team:finance#member)" --> folder[folder:finance]
    folder -- parent --> doc
    carol((user:carol)) -- owner --> doc
    doc -. "viewer = owner ∪ editor ∪ direct viewer ∪ parent#viewer" .-> rule[schema]
```

لفحص هل تستطيع Alice عرض خطة الربع الثالث، يطبق المحرك مخطط `doc#viewer`: يبحث عن Alice مالكًا، أو محررًا، أو مشاهدًا مباشرًا للمستند، ثم يتبع `parent` إلى مجلد Finance ويفحص `folder#viewer`. وتتضمن تلك العلاقة مجموعة المستخدمين `team:finance#member`، وAlice عضو. يوجد مسار، فالإجابة نعم. وإزالة Alice من الفريق تكسر المسار، فيصبح كل مستند بُلغ عبره غير مرئي لـAlice دفعة واحدة.

## مثال

ينفذ مخطط TypeScript هذا محركًا صغيرًا على طريقة Zanzibar: صفوف، ومخطط بعلاقات محسوبة وموروثة، وفحص بحماية من الدورات وحد للعمق. ويضيف نظام إنتاج الحفظ، والفهارس، والتخزين المؤقت، ورموز الاتساق.

```typescript
type ObjectRef = `${string}:${string}`;      // "doc:q3-plan"
type SubjectRef = ObjectRef | `${ObjectRef}#${string}`; // "user:alice" or "team:finance#member"

interface Tuple {
  object: ObjectRef;
  relation: string;
  subject: SubjectRef;
}

type Rewrite =
  | { kind: "this" }                                  // direct tuples on this relation
  | { kind: "computed"; relation: string }            // another relation on the same object
  | { kind: "tupleToUserset"; via: string; relation: string }; // follow "via", check relation there

type Schema = Record<string, Record<string, readonly Rewrite[]>>; // type -> relation -> union of rewrites

export class RelationshipStore {
  private readonly byObjectRelation = new Map<string, Set<SubjectRef>>();

  write(tuple: Tuple): void {
    const key = `${tuple.object}#${tuple.relation}`;
    const set = this.byObjectRelation.get(key) ?? new Set<SubjectRef>();
    set.add(tuple.subject);
    this.byObjectRelation.set(key, set);
  }

  delete(tuple: Tuple): void {
    this.byObjectRelation.get(`${tuple.object}#${tuple.relation}`)?.delete(tuple.subject);
  }

  subjects(object: ObjectRef, relation: string): ReadonlySet<SubjectRef> {
    return this.byObjectRelation.get(`${object}#${relation}`) ?? new Set();
  }
}

export class PermissionChecker {
  constructor(
    private readonly schema: Schema,
    private readonly store: RelationshipStore,
    private readonly maxDepth = 25,
  ) {}

  check(object: ObjectRef, relation: string, user: ObjectRef): boolean {
    return this.visit(object, relation, user, 0, new Set());
  }

  private visit(object: ObjectRef, relation: string, user: ObjectRef, depth: number, seen: Set<string>): boolean {
    if (depth > this.maxDepth) throw new Error(`Relationship graph too deep at ${object}#${relation}`);
    const key = `${object}#${relation}`;
    if (seen.has(key)) return false; // cycle: this branch adds nothing new
    seen.add(key);

    const type = object.slice(0, object.indexOf(":"));
    const rewrites = this.schema[type]?.[relation];
    if (!rewrites) throw new Error(`Unknown relation ${type}#${relation}`);

    for (const rewrite of rewrites) {
      switch (rewrite.kind) {
        case "this":
          for (const subject of this.store.subjects(object, relation)) {
            if (subject === user) return true;
            if (subject.includes("#")) {
              const [setObject, setRelation] = subject.split("#") as [ObjectRef, string];
              if (this.visit(setObject, setRelation, user, depth + 1, seen)) return true;
            }
          }
          break;
        case "computed":
          if (this.visit(object, rewrite.relation, user, depth + 1, seen)) return true;
          break;
        case "tupleToUserset":
          for (const linked of this.store.subjects(object, rewrite.via)) {
            if (this.visit(linked as ObjectRef, rewrite.relation, user, depth + 1, seen)) return true;
          }
          break;
      }
    }
    return false;
  }
}
```

المخطط والاستخدام لمنتج المستندات:

```typescript
const schema: Schema = {
  user: {},
  team: { member: [{ kind: "this" }] },
  org: { admin: [{ kind: "this" }] },
  folder: {
    org: [{ kind: "this" }],
    parent: [{ kind: "this" }],
    editor: [{ kind: "this" }, { kind: "tupleToUserset", via: "parent", relation: "editor" }],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
      { kind: "tupleToUserset", via: "org", relation: "admin" },
    ],
  },
  doc: {
    parent: [{ kind: "this" }],
    owner: [{ kind: "this" }],
    editor: [
      { kind: "this" },
      { kind: "computed", relation: "owner" },
      { kind: "tupleToUserset", via: "parent", relation: "editor" },
    ],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
    ],
  },
};

const store = new RelationshipStore();
const authz = new PermissionChecker(schema, store);

// Written by application code when users create, share, move, and join.
store.write({ object: "team:finance", relation: "member", subject: "user:alice" });
store.write({ object: "folder:finance", relation: "viewer", subject: "team:finance#member" });
store.write({ object: "folder:finance", relation: "org", subject: "org:acme" });
store.write({ object: "doc:q3-plan", relation: "parent", subject: "folder:finance" });
store.write({ object: "doc:q3-plan", relation: "owner", subject: "user:carol" });
store.write({ object: "doc:q3-plan", relation: "editor", subject: "user:bob" });
store.write({ object: "org:acme", relation: "admin", subject: "user:dana" });

console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // true, via team and folder
console.log(authz.check("doc:q3-plan", "editor", "user:alice")); // false
console.log(authz.check("doc:q3-plan", "viewer", "user:dana"));  // true, org admin via folder
console.log(authz.check("doc:q3-plan", "editor", "user:carol")); // true, owner implies editor

store.delete({ object: "team:finance", relation: "member", subject: "user:alice" });
console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // false
```

لا يحتوي التطبيق أبدًا قاعدة مثل «مشاهدو مجلد يستطيعون عرض مستنداته». بل يكتب الحقائق حين تحدث ويطرح الأسئلة. ونقل مستند تغيير صف واحد (`parent` الخاص به)، مهما كان عدد الناس الذين يؤثر فيهم ذلك النقل.

## متى تستخدمه

- حين يشارك المستخدمون كائنات منفردة مع مستخدمين آخرين، أو فرق، أو روابط، كما في محررات المستندات، وتخزين الملفات، واستضافة الكود، وأدوات المشاريع.
- حين ترث الصلاحيات عبر هرميات احتواء مثل المؤسسة، والمشروع، والمجلد، والملف.
- حين تتداخل المجموعات وتتغير كثيرًا، ويجب أن يتبع الوصول تغيرات العضوية فورًا.
- حين يجب أن تعطي خدمات كثيرة الإجابة نفسها، فتريد خدمة تفويض واحدة بمخطط واحد.
- حين تحتاج كلًّا من «هل يستطيع المستخدم U الوصول إلى الكائن O؟» و«أي الكائنات يستطيع U الوصول إليها؟» من البيانات نفسها.

## متى لا تستخدمه

- حين يتبع الوصول بضع وظائف دون مشاركة لكل كائن. فـ[التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/) أبسط.
- حين تعتمد القرارات أساسًا على خصائص المورد والسياق (المبلغ، والتصنيف، والوقت، والجهاز). يعبّر [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/) عن ذلك مباشرة؛ وتضيف أنظمة ReBAC كثيرة شروط سمات للباقي.
- حين لا تستطيع إبقاء مخزن الصفوف متزامنًا مع مصدر الحقيقة. فالرسم البياني للعلاقات المتقادم يمنح وصولًا يعتقد المنتج أنه أُلغي.
- لتطبيق صغير حيث «المالك أو المشارك معه» ربط SQL مفهرس واحد. فخدمة تفويض كاملة بنية تحتية كثيرة لذلك.
- حين ينبغي أن يحمل المورد سلطته الخاصة، كرابط يستطيع أي أحد فتحه. وهذا أقرب إلى [الأمان القائم على القدرات](../الأمان-القائم-على-القدرات/) أو [مفتاح الخادم](../مفتاح-الخادم/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ينمذج المشاركة، والمجموعات، والاحتواء بشكل طبيعي | يتطلب خدمة ومخزن بيانات مخصصين عاليي التوفر |
| إجابة واحدة متسقة عبر كل الخدمات | تكرر الصفوف حقائق من قاعدة بيانات التطبيق؛ وقد تنجرف الكتابات المزدوجة |
| تسري تغيرات العضوية والهرمية فورًا | تجعل الرسوم البيانية العميقة أو العريضة الفحوص مكلفة دون تخزين مؤقت دقيق |
| يدعم الفحوص والسرد العكسي معًا | يحتاج الاتساق (مشكلة «العدو الجديد») رموز لقطات أو آليات مشابهة |
| المخطط صغير وقابل للمراجعة | تلائم الشروط السياقية (الوقت، والمبلغ) بشكل سيئ دون امتدادات |

التوتر المحوري بين المركزية والمحلية. تعطي خدمة علاقات مركزية كل سطح منتج الإجابة نفسها وتجعل الإلغاء فوريًا، لكنها تصبح اعتمادية على المسار الحرج لكل طلب، ويجب أن تبقى بياناتها متزامنة مع سجلات التطبيق الخاصة. ويحسم Zanzibar هذا بالتكرار العالمي، والتخزين المؤقت الكثيف، ورموز الاتساق (المسماة zookies) التي تتيح لعميل طلب إجابة طازجة على الأقل بقدر كتابة معينة. وتقبل الأنظمة الأصغر عادةً تقادمًا محدودًا للقراءات ولا تطلب فحوصًا طازجة إلا بعد الكتابات التي تغيّر الصلاحيات.

## ملاحظات التنفيذ

- **أبقِ المخطط صغيرًا.** بضعة أنواع علاقات لكل نوع كائن، مع صلاحيات محسوبة منها، أسهل استدلالًا من عشرات العلاقات المباشرة.
- **اكتب الصفوف في المعاملة نفسها مع تغيير النطاق** حين يعيش المخزن في قاعدة بياناتك، أو استخدم صندوقًا صادرًا حين يكون خدمة منفصلة، حتى لا تنجرف المشاركة والصلاحيات.
- **خطط لمشكلة العدو الجديد.** بعد إلغاء الوصول، يجب أن تستخدم أي قراءة تالية لقطة جديدة على الأقل بقدر الإلغاء.
- **حدّ البحث.** افرض عمقًا أقصى واكشف الدورات، كما يفعل المثال، وأطلق إنذارًا على المخططات التي تنتج مسارات عميقة.
- **احسب مسبقًا حيث يُثمر.** يسطّح فهرس Leopard في Zanzibar عضوية المجموعات المتداخلة بعمق؛ ويخدم [العرض المجسّد](../العرض-المجسّد/) لـ«المستندات المرئية للمستخدم» صفحات السرد.
- **رشّح نتائج البحث بعد الاسترجاع أو بحقول قوائم وصول محسوبة مسبقًا.** سؤال خدمة التفويض عن كلٍّ من 10,000 نتيجة بحث بطيء جدًا؛ رشّح لاحقًا صفحة في كل مرة أو فهرس الرؤية.
- **احصر بالمستأجر.** ابدأ معرّفات الكائنات ببادئة المستأجر، أو شغّل مخازن منفصلة، حتى لا تستطيع علة في المخطط ربط عميلين (انظر [تعدد المستأجرين](../تعدد-المستأجرين/)).

## استخدامات معروفة

- يخدم نظام Google Zanzibar التفويض لـGoogle Drive وYouTube وCalendar وCloud وMaps، كما وُصف في ورقته لمؤتمر USENIX ATC عام 2019.
- ينفذ OpenFGA، مشروع من Cloud Native Computing Foundation بدأ في Auth0، نموذجًا مستوحى من Zanzibar.
- SpiceDB من AuthZed قاعدة بيانات مفتوحة المصدر مستوحاة من Zanzibar بلغة مخطط ورموز اتساق.
- ينفذ Ory Keto صفوف علاقات على طريقة Zanzibar.
- تطبق الشبكات الاجتماعية قواعد علاقات مثل «يجوز لأصدقاء الأصدقاء رؤية هذا المنشور»، السياق الذي اقتُرح فيه المصطلح أولًا.

## أنماط ذات صلة

- [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/): يستطيع ReBAC التعبير عن RBAC (الدور علاقة بكائن مؤسسة) لكنه يضيف علاقات لكل كائن ووراثة.
- [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/): يقرر بناءً على محمولات السمات لا مسارات الرسم البياني؛ وتضيف النماذج الهجينة شروط سمات إلى العلاقات.
- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): حيث تستدعي التطبيقات واجهة الفحص البرمجية.
- [الأمان القائم على القدرات](../الأمان-القائم-على-القدرات/): تسافر السلطة مع مرجع بدلًا من البحث عنها في رسم بياني مركزي.
- [العرض المجسّد](../العرض-المجسّد/): فهارس عكسية محسوبة مسبقًا لسرد ما يستطيع المستخدم رؤيته.
- [تعدد المستأجرين](../تعدد-المستأجرين/): يجب تصميم عزل المستأجرين في معرّفات الكائنات والمخططات.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): تتيح المشاركة لكل كائن للمستخدمين منح الوصول الذي يحتاجه المتعاون بالضبط.

## المراجع وقراءات إضافية

- Ruoming Pang وRamón Cáceres وMike Burrows وآخرون، «Zanzibar: Google's Consistent, Global Authorization System»، 2019 USENIX Annual Technical Conference. <https://www.usenix.org/conference/atc19/presentation/pang>
- Carrie E. Gates، «Access Control Requirements for Web 2.0 Security and Privacy»، IEEE Web 2.0 Privacy and Security Workshop، 2007.
- Philip W. L. Fong، «Relationship-Based Access Control: Protection Model and Policy Language»، Proceedings of the First ACM Conference on Data and Application Security and Privacy (CODASPY)، 2011.
- توثيق OpenFGA. <https://openfga.dev/>
- AuthZed، توثيق SpiceDB. <https://authzed.com/docs>
- OWASP، «Authorization Cheat Sheet»، OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- ويكيبيديا، «Relationship-based access control». <https://en.wikipedia.org/wiki/Relationship-based_access_control>
