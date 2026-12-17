---
title: السياسة كشيفرة
slug: السياسة-كشيفرة
category: devops
kind: pattern
summary: اكتب قواعد المؤسسة للأمان، والامتثال، والعمليات كودًا ذا إصدارات ومختبرًا تقيّمه الأدوات آليًا مقابل التغييرات والأنظمة الجارية.
aliases:
  - السياسة كشيفرة
  - الامتثال كود
  - الحواجز الواقية كود
  - Policy as Code
  - Compliance as Code
  - Guardrails as Code
tags:
  - devops
  - security
  - compliance
  - governance
related:
  - البنية-التحتية-كشيفرة
  - gitops
  - نقطة-إنفاذ-السياسات
  - التحكم-في-الوصول-القائم-على-السمات
  - خط-أنابيب-النشر
  - الإعدادات-الافتراضية-الآمنة-عند-الفشل
  - الدفاع-المتعمق
  - مسار-التدقيق
---
# السياسة كشيفرة

## ملخص

تعبّر السياسة كود عن قواعد مثل «يجب ألا تكون حاويات التخزين عامة»، أو «تحتاج قواعد بيانات الإنتاج حماية من الحذف»، أو «يجب ألا تعمل الحاويات بصلاحية الجذر» كودًا قابلًا للقراءة الآلية. يعيش ذلك الكود في التحكم بالإصدارات، وله اختبارات، ويُقيّم آليًا: في طلبات السحب، وفي خطوط النشر، وعند القبول في عنقود، ومقابل الموارد الجارية. ويحجب الانتهاك التغيير أو يعلّمه بتفسير دقيق بدلًا من انتظار مراجع بشري ليلاحظه.

## أسماء أخرى

الامتثال كود (Compliance as Code)، والحواجز الواقية كود (Guardrails as Code). ويسمّي بعض المورّدين المكون المنفّذ «محرك سياسات» والقواعد «سياسات» أو «قيودًا».

## الغرض

تحويل القواعد المكتوبة إلى فحوص قابلة للتنفيذ تجري باتساق على كل تغيير، حتى تتدرج الحوكمة مع معدل التغيير وتُلتقط الانتهاكات قبل أن تصل إلى الإنتاج.

## المشكلة

ينتقل تاجر تجزئة إلى السحابة ويتبنى [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/). تشحن الآن ثلاثون فرقة منتجات تغييرات بنية تحتية يوميًا. ويحتفظ فريق الأمان بويكي من أربعين صفحة من القواعد: شفّر البيانات المخزنة، ولا تفتح SSH إلى الإنترنت أبدًا، ووسم كل مورد بمركز تكلفة، ولا تستخدم إلا المناطق المعتمدة، واحتفظ بسجلات التدقيق سنة.

يحدث الفرض في مراجعة معمارية أسبوعية وتدقيق ربع سنوي. المراجعة طابور؛ تنتظر الفرق أيامًا حتى يقرأ مهندس أمان خططها. والمراجعون متعبون وغير متسقين: يوافق أحدهم على حاوية عامة لأن الوصف يقول «أصول ساكنة»، ويرفض آخر الشيء نفسه. ويجد التدقيق الربع سنوي أربعين انتهاكًا كانت حية لأسابيع، بما فيها لقطة قاعدة بيانات مشاركة علنًا. وتصبح كل نتيجة تذكرة تنافس عمل الميزات.

القواعد معقولة. المشكلة أنها نثر، يطبّقه أشخاص، بعد الواقعة. النثر ملتبس، والأشخاص لا يتدرجون إلى ثلاثين فرقة، و«بعد الواقعة» يعني أن التعرض حدث أصلًا.

## السياق والقوى المؤثرة

- **يتجاوز حجم التغيير المراجعة اليدوية.** ينتج التسليم الآلي تغييرات أكثر مما يستطيع أي مجلس مراجعة قراءته بعناية.
- **يجب تطبيق القواعد باتساق.** ينبغي ألا يصل مراجعان يقرآن القاعدة نفسها إلى حكمين مختلفين.
- **ينبغي أن تأتي التغذية الراجعة مبكرًا.** الانتهاك الموجود في طلب سحب يكلّف دقائق؛ والموجود في تدقيق يكلّف أيامًا ويحمل مخاطر.
- **تتغير القواعد.** تضيف اللوائح الجديدة، والخدمات الجديدة، والدروس من الحوادث كلها قواعد أو تعدّلها، وتحتاج تلك التغييرات مراجعة أيضًا.
- **الاستثناءات حقيقية.** تحتاج بعض أحمال العمل مشروعًا ما تمنعه قاعدة، ويجب أن يكون الاستثناء صريحًا، ومملوكًا، ومنتهي الصلاحية.
- **يولّد الحجب المفرط التحايلات.** إن كانت السياسات مزعجة أو غامضة، تلتف الفرق حولها.
- **توجد عدة نقاط فرض.** تلتقط مراجعة الكود، والخط، والقبول وقت النشر، والمسح وقت التشغيل كلٌّ منها أشياء مختلفة.

## الحل

اكتب كل قاعدة دالة قرار صغيرة نقية على مدخل منظم: تغيير بنية تحتية مخطط، أو بيان Kubernetes، أو طلب واجهة برمجية، أو جرد للموارد الجارية. تعيد الدالة سماحًا أو رفضًا، مع سبب يقرؤه الإنسان. وخزّن السياسات في التحكم بالإصدارات، واختبرها بمدخلات نموذجية، وقيّمها آليًا عند كل نقطة قد يتسلل منها تغيير.

الحركة المفتاحية فصل القرار عن الفرض. يتخذ محرك السياسات القرارات؛ وتسأل نقاط الفرض (مهمة CI، أو خطاف قبول في Kubernetes، أو خدمة سياسات مزوّد سحابي) المحرك وتتصرف بناءً على الإجابة. فيمكن للقاعدة نفسها حينئذ أن تجري مبكرًا في طلب سحب نصيحةً ولاحقًا عند القبول بوابةً صارمة.

المشاركون:

- **السياسة**: قاعدة بلغة سياسات (Rego لـOpen Policy Agent، وSentinel، وCedar، وYAML في Kyverno) أو بلغة عامة الغرض، مع بيانات وصفية مثل الشدة والمالك.
- **مستند المدخل**: البيانات المنظمة قيد التقييم، مثلًا خطة Terraform مصدّرة JSON.
- **محرك السياسات**: يقيّم السياسات مقابل المدخل ويعيد القرارات.
- **نقطة الفرض**: المكان الذي يطلب قرارًا ويحجب، أو يحذّر، أو يسجّل. وبمصطلحات التحكم بالوصول هذه [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/).
- **سجل الاستثناءات**: قائمة ذات إصدارات بالإعفاءات المعتمدة، لكلٍّ منها سبب، ومالك، وتاريخ انتهاء.
- **اختبارات السياسات**: مدخلات نموذجية بقرارات متوقعة، تُشغّل في خط مستودع السياسات الخاص.

## البنية

```mermaid
flowchart LR
    PolicyRepo[(Policy repo: rules, tests, exceptions)] --> Engine[Policy engine]
    Change[IaC change or manifest] --> CI[Pull request check]
    CI -->|plan as JSON| Engine
    Engine -->|deny with reasons| CI
    Deploy[Cluster or cloud API] --> Admission[Admission control]
    Admission -->|object| Engine
    Engine -->|allow or deny| Admission
    Scanner[Runtime scanner] -->|inventory| Engine
    Engine -->|findings| Report[Compliance report]
```

يغذي مستودع السياسات نفسه كل نقطة فرض. في طلب سحب، يحوّل الخط التغيير المقترح إلى مدخل منظم ويسأل المحرك؛ وتظهر حالات الرفض تعليقات مراجعة بأسباب. ووقت النشر، يسأل التحكم بالقبول مجددًا، وهذا يلتقط أي شيء تجاوز الخط. ويقيّم ماسح دوري الموارد الجارية لالتقاط الانجراف والموارد المنشأة قبل وجود القاعدة. وكل نقطة اختيارية وحدها، ومعًا تعطي [الدفاع المتعمق](../الدفاع-المتعمق/).

## مثال

كثيرًا ما تكتب الفرق السياسات بـRego وتقيّمها بـOpen Policy Agent أو Conftest. ولإبقاء الآلية مرئية، ينفذ هذا المثال محرك سياسات صغيرًا بـTypeScript يقيّم صيغة JSON لخطة Terraform (المنتجة بـ`terraform show -json plan.out`). كل سياسة دالة نقية من تغيير مورد واحد إلى صفر انتهاكات أو أكثر.

```typescript
type Action = "create" | "update" | "delete" | "read" | "no-op";

export interface ResourceChange {
  address: string;  // for example "aws_s3_bucket.invoices"
  type: string;
  change: { actions: Action[]; after: Record<string, unknown> | null };
}

export interface Plan {
  resource_changes?: ResourceChange[];
}

export interface Violation {
  policyId: string;
  address: string;
  severity: "deny" | "warn";
  message: string;
}

export interface Policy {
  id: string;
  severity: "deny" | "warn";
  appliesTo: (rc: ResourceChange) => boolean;
  check: (rc: ResourceChange) => string | undefined; // reason if violated
}

export interface Exception {
  policyId: string;
  address: string;
  reason: string;
  expires: string; // ISO date
}

const creatingOrUpdating = (rc: ResourceChange) =>
  rc.change.actions.includes("create") || rc.change.actions.includes("update");

export const policies: Policy[] = [
  {
    id: "storage-no-public-acl",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_s3_bucket_acl" && creatingOrUpdating(rc),
    check: (rc) => {
      const acl = rc.change.after?.["acl"];
      return acl === "public-read" || acl === "public-read-write" ? `ACL "${acl}" makes the bucket public` : undefined;
    },
  },
  {
    id: "db-deletion-protection",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_db_instance" && creatingOrUpdating(rc),
    check: (rc) => (rc.change.after?.["deletion_protection"] === true ? undefined : "deletion_protection must be true"),
  },
  {
    id: "no-stateful-replacement",
    severity: "deny",
    appliesTo: (rc) => ["aws_db_instance", "aws_s3_bucket", "aws_dynamodb_table"].includes(rc.type),
    check: (rc) =>
      rc.change.actions.includes("delete") && rc.change.actions.includes("create")
        ? "this change replaces a stateful resource and would destroy its data"
        : undefined,
  },
  {
    id: "cost-center-tag",
    severity: "warn",
    appliesTo: (rc) => creatingOrUpdating(rc) && rc.change.after !== null && "tags" in rc.change.after,
    check: (rc) => {
      const tags = (rc.change.after?.["tags"] ?? {}) as Record<string, string>;
      return tags["cost-center"] ? undefined : 'missing "cost-center" tag';
    },
  },
];

export function evaluate(plan: Plan, rules: Policy[], exceptions: Exception[], today = new Date()): Violation[] {
  const waived = (policyId: string, address: string) =>
    exceptions.some((e) => e.policyId === policyId && e.address === address && new Date(e.expires) > today);

  return (plan.resource_changes ?? []).flatMap((rc) =>
    rules
      .filter((p) => p.appliesTo(rc))
      .flatMap((p) => {
        const reason = p.check(rc);
        if (!reason || waived(p.id, rc.address)) return [];
        return [{ policyId: p.id, address: rc.address, severity: p.severity, message: reason }];
      }),
  );
}
```

تقرأ خطوة الخط الخطة، وتقيّمها، وتطبع كل نتيجة، ولا تفشل إلا عند `deny`:

```typescript
import { readFile } from "node:fs/promises";

const plan = JSON.parse(await readFile("plan.json", "utf8")) as Plan;
const exceptions = JSON.parse(await readFile("policy/exceptions.json", "utf8")) as Exception[];

const violations = evaluate(plan, policies, exceptions);
for (const v of violations) {
  console.log(`[${v.severity.toUpperCase()}] ${v.policyId} ${v.address}: ${v.message}`);
}

if (violations.some((v) => v.severity === "deny")) {
  console.error("Policy check failed. Fix the change or request a time-limited exception.");
  process.exitCode = 1;
}
```

السياسات كود، فتحصل على اختبارات مثل أي كود آخر:

```typescript
import { describe, expect, it } from "vitest";

describe("db-deletion-protection", () => {
  const change = (after: Record<string, unknown>): Plan => ({
    resource_changes: [{ address: "aws_db_instance.orders", type: "aws_db_instance", change: { actions: ["create"], after } }],
  });

  it("denies a database without deletion protection", () => {
    expect(evaluate(change({ deletion_protection: false }), policies, [])).toContainEqual(
      expect.objectContaining({ policyId: "db-deletion-protection", severity: "deny" }),
    );
  });

  it("honors an unexpired exception", () => {
    const waiver = { policyId: "db-deletion-protection", address: "aws_db_instance.orders", reason: "ephemeral load test", expires: "2099-01-01" };
    expect(evaluate(change({ deletion_protection: false }), policies, [waiver])).toEqual([]);
  });
});
```

## متى تستخدمه

- تغيّر فرق كثيرة البنية التحتية أو تنشر أحمال عمل، وأصبحت المراجعة المركزية عنق زجاجة أو ختمًا مطاطيًا.
- لديك قواعد يمكن البت فيها من بيانات منظمة: قيم الإعدادات، والوسوم، والمناطق، والتعرض الشبكي، ومصادر الصور.
- يطلب منك المنظمون أو العملاء إثبات أن الضوابط مفروضة، لا موثّقة فقط.
- يجب أن تصمد القاعدة نفسها عبر عدة منصات أو نقاط فرض.
- مررت بحوادث سببتها تغييرات كانت قاعدة بسيطة ستلتقطها.

## متى لا تستخدمه

- للأحكام التي تحتاج سياقًا لا تراه الآلة، مثل هل تلائم معمارية حاجة عمل. أبقِ البشر لتلك.
- حين لا تزال قواعدك غير مستقرة. تقنين سياسة تتغير أسبوعيًا يخلق اضطرابًا؛ شغّلها في وضع التحذير فقط حتى تستقر.
- لفريق صغير بحفنة موارد، حيث تكون قائمة تحقق في قالب طلب السحب أرخص.
- بديلًا عن الافتراضيات الآمنة. إن أنشأت وحدة منصة موارد مشفرة وخاصة افتراضيًا، فهذا أفضل من سياسة ترفض غير الآمنة؛ انظر [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أحكام متسقة وفورية على كل تغيير | السياسات كود وتحتاج ملكية، واختبارًا، وصيانة |
| تصل التغذية الراجعة في طلب السحب، لا في التدقيق | لغات السياسات مثل Rego لها منحنى تعلم |
| القواعد ذات إصدارات، ومراجعة، وقابلة للتدقيق | تدفع السياسات المزعجة أو الغامضة الفرق إلى التحايل عليها |
| تجري القاعدة نفسها عند عدة نقاط فرض | لا ترى القواعد إلا البيانات المعطاة لها؛ والفجوات غير مرئية |
| استثناءات صريحة منتهية الصلاحية بدلًا من الصامتة | قد تصبح فرق السياسات المركزية عنق زجاجة جديدًا |

التوتر المحوري بين الصرامة والتدفق. كل سياسة تحجب تمنع فئة من الأخطاء وتوقف أيضًا بعض التغييرات المشروعة التي لم يتوقعها المؤلف. وتكسب السياسات الثقة حين تكون رسائلها دقيقة، وحين تبدأ في وضع التحذير وتتخرج إلى الرفض، وحين يسهل طلب الاستثناءات وتنتهي آليًا. وعامل الإيجابيات الكاذبة عللًا في السياسة، لا مشكلة المستخدم.

## ملاحظات التنفيذ

- **انقل يسارًا، ثم افرض يمينًا.** شغّل السياسات في طلبات السحب لتغذية راجعة سريعة، ومجددًا عند القبول أو وقت النشر، لأن الخطوط يمكن تجاوزها.
- **اكتب الرسائل للشخص الذي سيقرؤها.** قل ما الخطأ، ولماذا توجد القاعدة، وكيف يُصلح. واربط بمصدر السياسة.
- **أصدر السياسات وثبّتها.** ينبغي أن تقيّم الخطوط إصدار سياسة معروفًا، حتى لا يكسر تغيير سياسة بناءات غير ذات صلة دون تحذير.
- **استخدم مستويات شدة.** قدّم القواعد الجديدة تحذيرات، وقِس كم مرة تنطلق، ثم رقّها إلى رفض.
- **اجعل الاستثناءات بيانات.** احتفظ بها في التحكم بالإصدارات بمالك وانتهاء، وأبلغ عنها؛ قائمة الاستثناءات التي تنمو فقط إشارة.
- **اختبر الاتجاهين.** تحتاج كل سياسة مدخلًا واحدًا على الأقل ينجح وواحدًا يفشل، كما في المثال.
- **افصله عن التحكم بالوصول.** السياسة كود ممارسة تسليم لأي قاعدة. و[التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/) و[التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/) نموذجان لقرارات التفويض، تستطيع محركات السياسات مثل Open Policy Agent وCedar تنفيذها أيضًا. والفرق الغرض: حوكمة التغييرات مقابل من يجوز له فعل ماذا وقت الطلب.
- **لا تنسَ وقت التشغيل.** الموارد المنشأة بوحدات التحكم، أو الخطوط الأقدم، أو الحسابات الأخرى لا تمر أبدًا عبر فحوص طلبات السحب لديك. امسح الحالة الجارية بالقواعد نفسها.

## استخدامات معروفة

- يقيّم Open Policy Agent، وهو مشروع متخرج في CNCF، سياسات مكتوبة بـRego ويُستخدم في الخطوط، وبوابات الواجهات البرمجية، وKubernetes.
- يشغّل Conftest سياسات Open Policy Agent مقابل ملفات إعدادات منظمة مثل خطط Terraform وبيانات Kubernetes.
- يفرض OPA Gatekeeper وKyverno السياسات متحكمات قبول في Kubernetes.
- يفرض HashiCorp Sentinel السياسات في Terraform Cloud ومنتجات HashiCorp أخرى.
- تقيّم Azure Policy وقواعد AWS Config الموارد السحابية مقابل قواعد معلنة باستمرار.
- Cedar لغة سياسات مفتوحة المصدر من AWS لقرارات التفويض.

## أنماط ذات صلة

- [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/): ينتج التغييرات القابلة للقراءة الآلية التي تقيّمها السياسات.
- [GitOps](../gitops/): تجري السياسات على طلبات السحب إلى مستودع الإعدادات وعند القبول في العنقود.
- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): المكون الذي يطلب قرارًا ويفرضه؛ وتوفر السياسة كود منطق القرار.
- [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/): نموذج تفويض يُنفذ كثيرًا بالمحركات نفسها.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): المكان الأكثر شيوعًا لتشغيل فحوص السياسات.
- [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/): المنع افتراضيًا، مكمّلًا للاكتشاف بالسياسة.
- [الدفاع المتعمق](../الدفاع-المتعمق/): نقاط الفرض المتعددة دفاع متعدد الطبقات.
- [مسار التدقيق](../مسار-التدقيق/): قرارات السياسات والاستثناءات أدلة تدقيق.

## المراجع وقراءات إضافية

- توثيق Open Policy Agent. <https://www.openpolicyagent.org/docs>
- Open Policy Agent، «Terraform» (استخدام OPA لاختبار خطط Terraform). <https://www.openpolicyagent.org/docs/terraform>
- Jimmy Ray، *Policy as Code: Improving Cloud Native Security*، O'Reilly Media، 2024.
- HashiCorp، «JSON output format»، توثيق Terraform. <https://developer.hashicorp.com/terraform/internals/json-format>
- HashiCorp، توثيق Sentinel. <https://developer.hashicorp.com/sentinel>
- توثيق Kubernetes، «Admission Control in Kubernetes». <https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/>
- Microsoft، «Overview of Azure Policy»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/governance/policy/overview>
- توثيق Conftest. <https://www.conftest.dev/>
- Kief Morris، *Infrastructure as Code: Dynamic Systems for the Cloud Age*، الطبعة الثانية، O'Reilly Media، 2020.
