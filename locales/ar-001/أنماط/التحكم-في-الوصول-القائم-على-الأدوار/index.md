---
title: التحكم في الوصول القائم على الأدوار
slug: التحكم-في-الوصول-القائم-على-الأدوار
category: security
kind: pattern
summary: امنح الصلاحيات لأدوار مسماة تعكس الوظائف، ثم امنح المستخدمين الأدوار، حتى يتبع الوصول ما يفعله الناس لا من هم.
aliases:
  - التحكم في الوصول القائم على الأدوار
  - الأمن القائم على الأدوار
  - Role-Based Access Control
  - RBAC
  - Role-based security
tags:
  - authorization
  - access-control
  - identity
  - enterprise
related:
  - التحكم-في-الوصول-القائم-على-السمات
  - التحكم-في-الوصول-القائم-على-العلاقات
  - نقطة-إنفاذ-السياسات
  - مبدأ-أقل-الامتيازات
  - فصل-الامتيازات
  - تعدد-المستأجرين
  - مسار-التدقيق
---
# التحكم في الوصول القائم على الأدوار

## ملخص

يضع التحكم في الوصول القائم على الأدوار (RBAC) طبقة من الأدوار المسماة بين المستخدمين والصلاحيات. يعرّف المسؤولون أدوارًا تطابق الوظائف («وكيل دعم»، «مدير مستودع»)، ويلحقون الصلاحيات بالأدوار، ويسندون المستخدمين إلى الأدوار؛ ويجوز للمستخدم أداء عملية إن منحها أي من أدواره. وهو نموذج [التفويض](https://en.wikipedia.org/wiki/Authorization) الأوسع انتشارًا في برمجيات الأعمال لأنه يطابق طريقة تفكير المؤسسات أصلًا في المسؤولية.

## أسماء أخرى

RBAC، والأمن القائم على الأدوار (Role-based security). صاغ النموذج رسميًا David Ferraiolo وRichard Kuhn في NIST عام 1992 ووُحّد معيارًا باسم ANSI INCITS 359 عام 2004.

## الغرض

جعل قرارات الوصول قابلة للإدارة على نطاق المؤسسة بالتعبير عنها وظائف مستقرة، حتى يغيّر التوظيف، والانتقالات، والمغادرات حفنة من إسنادات الأدوار بدلًا من مئات الصلاحيات المنفردة.

## المشكلة

بدأ نظام إدارة الطلبات لدى موزع جملة بصلاحيات لكل مستخدم. كان لكل موظف صف من مربعات الاختيار: `orders.view`، و`orders.refund`، و`inventory.adjust`، و`pricing.edit`، وأربعون أخرى. حين انضمت Maria إلى فريق المرتجعات، نسخ مسؤول مربعات الاختيار من زميل. وحين انتقلت Maria إلى المشتريات بعد عام، أضاف أحدهم صلاحيات المشتريات ولم يُزل أحد صلاحيات المرتجعات.

بعد ثلاث سنوات، يسأل المدققون سؤالين. «من يستطيع إصدار استردادات فوق 10,000 دولار؟» يتطلب مسح مربعات اختيار كل مستخدم. و«لماذا يستطيع موظف المشتريات هذا الموافقة على الاستردادات؟» لا إجابة له يتذكرها أحد. ترك تمدد الصلاحيات (المسمى أحيانًا زحف الامتيازات) عشرات الناس بحقوق لم يعودوا يحتاجونها، وسيحصل الموظف الجديد التالي على ما تصادف أن راكمه زميله القالب. ويتوسع نموذج قائمة التحقق بحاصل ضرب المستخدمين في الصلاحيات، ولا يستطيع أحد الاستدلال على مصفوفة بذلك الحجم.

## السياق والقوى المؤثرة

- **تفكر المؤسسات بالوظائف.** يستطيع المديرون قول «يحتاج فريق المرتجعات استرداد الطلبات» أسهل بكثير من مراجعة 40 مربع اختيار لكل شخص.
- **يغيّر الناس وظائفهم أكثر مما تتغير الوظائف.** مجموعة المهام المسماة «وكيل مرتجعات» مستقرة لسنوات؛ والناس فيها ليسوا كذلك.
- **يحتاج المدققون أسئلة قابلة للإجابة.** يجب أن يكون لـ«من يحمل صلاحية الاسترداد، وعبر أي دور؟» إجابة سريعة قابلة للإثبات.
- **أقل الامتيازات.** ينبغي ألا يحمل كل مستخدم إلا الحقوق التي تتطلبها مهامه الحالية (انظر [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/)).
- **فصل المهام.** يجب ألا تقع بعض التركيبات، مثل إنشاء مورّد والموافقة على مدفوعات لذلك المورّد، على شخص واحد.
- **السياق مهم أحيانًا.** «يجوز للمديرين الموافقة على الاستردادات، لكن لمنطقتهم فقط» لا يلائم فحص دور خالصًا.
- **البساطة.** يحتاج المطورون فحصًا يستطيعون استدعاءه في كل مكان دون رحلة بعيدة أو لغة سياسات.

## الحل

أدخل **الأدوار** وحدةً للإسناد. لا تُمنح الصلاحيات إلا للأدوار؛ ولا يكتسب المستخدمون الصلاحيات إلا عبر الأدوار. ويصبح سؤال التفويض: هل يحمل أي دور مسند إلى هذا المستخدم هذه الصلاحية؟

يعرّف نموذج NIST أربعة مستويات، وتستخدم معظم الأنظمة الأول والثاني أو الثلاثة الأولى:

- **RBAC الأساسي**: المستخدمون، والأدوار، والصلاحيات (عملية مع نوع كائن)، وإسنادات المستخدمين إلى الأدوار، وإسنادات الأدوار إلى الصلاحيات، والجلسات التي يفعّل فيها المستخدم بعض أدواره.
- **RBAC الهرمي**: ترث الأدوار من أدوار أخرى، فيتضمن «قائد المرتجعات» كل ما لدى «وكيل المرتجعات»، وأكثر.
- **فصل المهام الساكن**: قيود تمنع إسناد أدوار متعارضة إلى المستخدم نفسه.
- **فصل المهام الديناميكي**: قيود تمنع تفعيل أدوار متعارضة في الجلسة نفسها، حتى إن حملها المستخدم كليهما.

المشاركون:

- **المستخدم**: شخص أو هوية خدمة.
- **الدور**: وظيفة مسماة، تعرّفها المؤسسة.
- **الصلاحية**: عملية معتمدة على نوع مورد، مثل `refund:approve`.
- **الإسنادات**: العلاقتان متعددتا الأطراف، المستخدم إلى الدور والدور إلى الصلاحية.
- **فحص التفويض**: دالة، تُستدعى عادةً عند [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/)، تجيب عن «هل يجوز لهذا المستخدم فعل هذا؟».

يجيب RBAC عن أسئلة حول العمليات على أنواع الموارد. ولا يقول بذاته أي الطلبات المنفردة يجوز للمستخدم مسها. ويُضاف الحصر بالمستأجر، أو المنطقة، أو الملكية عادةً بإسنادات أدوار محصورة بمورد (مثل «مدير منطقة EU») أو بجمع RBAC مع السمات أو العلاقات.

## البنية

```mermaid
classDiagram
    class User {
      id
    }
    class Role {
      name
      inherits: Role[]
    }
    class Permission {
      action
      resourceType
    }
    class RoleAssignment {
      scope
    }
    User "1" --> "*" RoleAssignment
    RoleAssignment "*" --> "1" Role
    Role "*" --> "*" Permission : grants
    Role "*" --> "*" Role : inherits
```

يحمل المستخدم إسنادات أدوار، محدودة اختياريًا بنطاق مثل مستأجر أو منطقة. ويمنح كل دور مجموعة صلاحيات وقد يرث صلاحيات الأدوار الأدنى. ووقت الفحص يوسّع النظام أدوار المستخدم عبر الهرم، ويوحّد صلاحياتها، ويبحث عن المطلوبة. ويمكن شرح كل إجابة مسارًا: المستخدم، والإسناد، والدور، وربما دور موروث، والصلاحية.

## مثال

يدعم نموذج TypeScript هذا هرم الأدوار، والإسنادات المحصورة بالمستأجر، وفصل المهام الساكن، والتفسيرات للتدقيق. الصلاحيات سلاسل حرفية مُنمّطة فيفشل خطأ مطبعي وقت الترجمة.

```typescript
type Permission =
  | "order:view"
  | "order:edit"
  | "refund:request"
  | "refund:approve"
  | "vendor:create"
  | "payment:approve"
  | "inventory:adjust";

interface RoleDefinition {
  name: string;
  permissions: readonly Permission[];
  inherits?: readonly string[];
}

interface RoleAssignment {
  userId: string;
  role: string;
  tenantId: string; // assignments are scoped to one tenant
}

export class AccessDeniedError extends Error {
  constructor(userId: string, permission: Permission, tenantId: string) {
    super(`User ${userId} lacks ${permission} in tenant ${tenantId}`);
    this.name = "AccessDeniedError";
  }
}

export class RoleCatalog {
  private readonly roles = new Map<string, RoleDefinition>();
  private readonly expanded = new Map<string, ReadonlySet<Permission>>();

  constructor(
    definitions: readonly RoleDefinition[],
    private readonly conflicts: readonly [string, string][] = [],
  ) {
    for (const def of definitions) this.roles.set(def.name, def);
    for (const def of definitions) this.expanded.set(def.name, this.expand(def.name, new Set()));
  }

  permissionsOf(role: string): ReadonlySet<Permission> {
    const perms = this.expanded.get(role);
    if (!perms) throw new Error(`Unknown role ${role}`);
    return perms;
  }

  checkSeparationOfDuty(roles: readonly string[]): void {
    for (const [a, b] of this.conflicts) {
      if (roles.includes(a) && roles.includes(b)) {
        throw new Error(`Roles ${a} and ${b} may not be held by the same user`);
      }
    }
  }

  private expand(role: string, visiting: Set<string>): Set<Permission> {
    if (visiting.has(role)) throw new Error(`Role hierarchy cycle at ${role}`);
    const def = this.roles.get(role);
    if (!def) throw new Error(`Unknown role ${role}`);
    visiting.add(role);
    const result = new Set<Permission>(def.permissions);
    for (const parent of def.inherits ?? []) {
      for (const p of this.expand(parent, visiting)) result.add(p);
    }
    visiting.delete(role);
    return result;
  }
}

export class RoleBasedAuthorizer {
  private readonly assignments: RoleAssignment[] = [];

  constructor(private readonly catalog: RoleCatalog) {}

  assign(assignment: RoleAssignment): void {
    const current = this.rolesOf(assignment.userId, assignment.tenantId);
    this.catalog.checkSeparationOfDuty([...current, assignment.role]);
    this.catalog.permissionsOf(assignment.role); // throws on unknown role
    this.assignments.push(assignment);
  }

  revoke(userId: string, role: string, tenantId: string): void {
    const i = this.assignments.findIndex(
      (a) => a.userId === userId && a.role === role && a.tenantId === tenantId,
    );
    if (i >= 0) this.assignments.splice(i, 1);
  }

  can(userId: string, permission: Permission, tenantId: string): boolean {
    return this.explain(userId, permission, tenantId) !== undefined;
  }

  demand(userId: string, permission: Permission, tenantId: string): void {
    if (!this.can(userId, permission, tenantId)) {
      throw new AccessDeniedError(userId, permission, tenantId);
    }
  }

  /** Returns the role that grants the permission, for audit logs. */
  explain(userId: string, permission: Permission, tenantId: string): string | undefined {
    return this.rolesOf(userId, tenantId).find((r) => this.catalog.permissionsOf(r).has(permission));
  }

  holdersOf(permission: Permission, tenantId: string): string[] {
    return [
      ...new Set(
        this.assignments
          .filter((a) => a.tenantId === tenantId && this.catalog.permissionsOf(a.role).has(permission))
          .map((a) => a.userId),
      ),
    ];
  }

  private rolesOf(userId: string, tenantId: string): string[] {
    return this.assignments.filter((a) => a.userId === userId && a.tenantId === tenantId).map((a) => a.role);
  }
}
```

الاستخدام في خدمة الطلبات. تعيش تعريفات الأدوار في ضبط يُراجع كالكود، وتفحص الخدمة الصلاحيات، لا أسماء الأدوار أبدًا.

```typescript
const catalog = new RoleCatalog(
  [
    { name: "returns-agent", permissions: ["order:view", "refund:request"] },
    { name: "returns-lead", permissions: ["refund:approve"], inherits: ["returns-agent"] },
    { name: "purchasing-clerk", permissions: ["order:view", "vendor:create"] },
    { name: "accounts-payable", permissions: ["payment:approve"] },
  ],
  [["purchasing-clerk", "accounts-payable"]], // create vendor and pay vendor must be split
);

const authz = new RoleBasedAuthorizer(catalog);
authz.assign({ userId: "maria", role: "returns-lead", tenantId: "acme-wholesale" });
authz.assign({ userId: "dev", role: "purchasing-clerk", tenantId: "acme-wholesale" });

async function approveRefund(userId: string, tenantId: string, refundId: string): Promise<void> {
  authz.demand(userId, "refund:approve", tenantId);
  console.info(`refund ${refundId} approved by ${userId} via ${authz.explain(userId, "refund:approve", tenantId)}`);
  // ...mark the refund approved and publish an event
}

await approveRefund("maria", "acme-wholesale", "rf-1009"); // allowed via returns-lead
console.log(authz.holdersOf("refund:approve", "acme-wholesale")); // ["maria"]

try {
  authz.assign({ userId: "dev", role: "accounts-payable", tenantId: "acme-wholesale" });
} catch (e) {
  console.warn((e as Error).message); // separation of duty violation
}
```

لاحظ أن `approveRefund` تطلب `refund:approve`، لا `returns-lead`. يلحم فحص أسماء الأدوار في الكود (`if (user.role === "admin")`) الهيكل التنظيمي في المصدر، ويصبح كل إعادة تنظيم عملية نشر.

## متى تستخدمه

- حين يتبع الوصول الوظيفة، والوظائف مستقرة إلى حد معقول وقليلة (عشرات، لا آلاف).
- حين يجب أن يمنح المسؤولون غير المطورين الوصول ويلغوه عبر واجهة مستخدم.
- حين يجب أن تجيب عن أسئلة التدقيق مثل «من يستطيع الموافقة على المدفوعات، ولماذا؟» بسرعة.
- حين تحتاج قيود فصل المهام لأنظمة امتثال مثل SOX أو PCI DSS.
- حين تكشف منصتك التحكم في الوصول للعملاء، الذين يتوقعون أسماء أدوار مألوفة (Viewer، وEditor، وAdmin).

## متى لا تستخدمه

- حين تعتمد القرارات على خصائص المورد المحدد أو الطلب: تصنيف السجل، أو المبلغ، أو وقت اليوم، أو موقع المستخدم. استخدم [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/)، ربما بجانب الأدوار.
- حين يتبع الوصول الملكية والمشاركة بين المستخدمين، مثل مستندات مشاركة مع زميل أو مجلدات ترثها محتوياتها. استخدم [التحكم في الوصول القائم على العلاقات](../التحكم-في-الوصول-القائم-على-العلاقات/).
- حين تجد نفسك تنشئ أدوارًا مثل `refund-approver-eu-under-5000`. فهذا انفجار الأدوار، ويعني أن السمات تنتمي إلى القرار.
- حين يحتاج تطبيق طرف ثالث مجموعة فرعية من حقوق مستخدم واحد. فهذا [التفويض المفوَّض](../التفويض-المفوَّض/)، الذي يضيّق أي نموذج تستخدمه تحته.
- لتطبيق صغير جدًا بمسؤول واحد والجميع سواسية. القيمة المنطقية الواحدة صادقة؛ وإطار الأدوار مراسم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يطابق طريقة وصف المؤسسات للمسؤولية | لا يستطيع التعبير عن شروط على المورد أو السياق دون امتدادات |
| فحوص رخيصة، ومحلية، وسريعة | انفجار الأدوار حين تُستخدم الأدوار لترميز السمات |
| تدقيق سهل: تُراجع الصلاحيات لكل دور، لا لكل مستخدم | تنجرف الأدوار عن الواقع ما لم تُراجع دوريًا |
| يغيّر المنضمون، والمنتقلون، والمغادرون بضعة إسنادات | خشن: كثيرًا ما يمنح «editor» أكثر مما تحتاجه أي مهمة واحدة |
| يدعم قيود فصل المهام | تحوّل أسماء الأدوار المتسربة إلى الكود إعادات التنظيم إلى عمليات نشر |
| مفهوم على نطاق واسع لدى المسؤولين والمدققين | يجب تصميم الحصر (لكل مستأجر، ولكل مشروع) من البداية |

التوتر المحوري بين البساطة والدقة. حفنة من الأدوار الواسعة سهلة الإدارة والتدقيق، لكنها تمنح أكثر مما يحتاجه كل مستخدم. وجعل الأدوار دقيقة بما يكفي لأقل الامتيازات يضاعفها حتى لا يستطيع المسؤولون تمييز `orders-editor-limited` عن `orders-editor-restricted`، وتختفي فائدة التدقيق. أبقِ الأدوار متوافقة مع الوظائف الحقيقية، واحصر الإسنادات بالمستأجر أو المشروع، وانقل الشروط السياقية حقًا إلى السمات بدلًا من أدوار أكثر.

## ملاحظات التنفيذ

- **افحص الصلاحيات، لا الأدوار،** في كود التطبيق. الأدوار بيانات؛ والصلاحيات العقد بين الكود والسياسة.
- **احصر الإسنادات** بمستأجر، أو مشروع، أو وحدة مؤسسية من اليوم الأول. فإضافة الحصر لاحقًا إلى جدول أدوار عام مؤلمة (انظر [تعدد المستأجرين](../تعدد-المستأجرين/)).
- **راجع دوريًا.** إعادة اعتماد الوصول (يؤكد المديرون أدوار كل مرؤوس كل ربع سنة) الدفاع القياسي ضد زحف الامتيازات.
- **سجّل مسار كل قرار** (المستخدم، والدور، والصلاحية) في [مسار التدقيق](../مسار-التدقيق/) حتى يكون لـ«لماذا سُمح بهذا؟» إجابة.
- **أخفق مغلقًا.** يجب أن ترفض الأدوار غير المعروفة، والإسنادات المفقودة، وأخطاء تحميل الكتالوج (انظر [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/)).
- **راقب الهرم.** تجعل سلاسل الوراثة العميقة رؤية ما يمنحه دور صعبة. أبقه ضحلًا واحسب مجموعات الصلاحيات الموسّعة وقت التحميل، كما يفعل المثال.
- **اختبر السياسة بيانات:** لكل دور، أكّد المجموعة الدقيقة من الصلاحيات التي يتوسع إليها، حتى يظهر تغيير في دور أب في المراجعة.

## استخدامات معروفة

- RBAC في Kubernetes، بكائنات `Role` و`ClusterRole` و`RoleBinding` و`ClusterRoleBinding` المحصورة بفضاءات الأسماء أو العنقود كله.
- Azure RBAC، الذي يسند تعريفات أدوار مدمجة أو مخصصة إلى أطراف على نطاق مجموعة الإدارة، أو الاشتراك، أو مجموعة الموارد، أو المورد.
- أدوار PostgreSQL، التي تعمل مستخدمين ومجموعات معًا وتمنح امتيازات على كائنات قاعدة البيانات.
- تكشف معظم منتجات البرمجيات كخدمة (مؤسسات GitHub، ومنتجات Atlassian، وملفات تعريف Salesforce ومجموعات صلاحياتها) نماذج قائمة على الأدوار لمسؤوليها.

## أنماط ذات صلة

- [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/): يقرر بناءً على سمات الفاعل، والمورد، والبيئة؛ وقد يكون الدور مجرد سمة واحدة بين كثيرات.
- [التحكم في الوصول القائم على العلاقات](../التحكم-في-الوصول-القائم-على-العلاقات/): يقرر بناءً على علاقات الرسم البياني مثل «مالك» أو «عضو في المجموعة التي تستطيع التحرير».
- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): حيث يُطبق فحص RBAC عند كل طلب.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): الهدف الذي يخدمه RBAC، ومقياس ما إذا كانت الأدوار واسعة جدًا.
- [فصل الامتيازات](../فصل-الامتيازات/): المبدأ وراء قيود فصل المهام.
- [تعدد المستأجرين](../تعدد-المستأجرين/): إسنادات الأدوار المحصورة بالمستأجر الطريقة المعتادة لالتقاء RBAC بالأنظمة متعددة المستأجرين.
- [مسار التدقيق](../مسار-التدقيق/): يسجّل من فعل ماذا وعبر أي دور.

## المراجع وقراءات إضافية

- David F. Ferraiolo وD. Richard Kuhn، «Role-Based Access Controls»، Proceedings of the 15th National Computer Security Conference، 1992.
- Ravi S. Sandhu وEdward J. Coyne وHal L. Feinstein وCharles E. Youman، «Role-Based Access Control Models»، *IEEE Computer*، المجلد 29، العدد 2، 1996. <https://doi.org/10.1109/2.485845>
- Ravi Sandhu وDavid Ferraiolo وRichard Kuhn، «The NIST Model for Role-Based Access Control: Towards a Unified Standard»، Proceedings of the Fifth ACM Workshop on Role-Based Access Control، 2000.
- David F. Ferraiolo وD. Richard Kuhn وRamaswamy Chandramouli، *Role-Based Access Control*، الطبعة الثانية، Artech House، 2007.
- NIST Computer Security Resource Center، مشروع «Role Based Access Control». <https://csrc.nist.gov/projects/role-based-access-control>
- توثيق Kubernetes، «Using RBAC Authorization». <https://kubernetes.io/docs/reference/access-authn-authz/rbac/>
- Microsoft، «What is Azure role-based access control (Azure RBAC)?»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/role-based-access-control/overview>
- OWASP، «Authorization Cheat Sheet»، OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- ويكيبيديا، «Role-based access control». <https://en.wikipedia.org/wiki/Role-based_access_control>
