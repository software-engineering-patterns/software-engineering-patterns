---
title: فصل الامتيازات
slug: فصل-الامتيازات
category: security
kind: pattern
summary: اشترط شرطين مستقلين أو أكثر، يحملها أناس، أو برامج، أو اعتمادات مختلفة، قبل السماح بفعل حساس، حتى لا يكفي إخفاق أو خيانة منفردة.
aliases:
  - فصل الامتيازات
  - قاعدة الشخصين
  - التحكم المزدوج
  - مبدأ العيون الأربع
  - Separation of Privilege
  - Two-person rule
  - Dual control
  - Four-eyes principle
tags:
  - saltzer-schroeder
  - access-control
  - insider-threat
  - approvals
related:
  - مبدأ-أقل-الامتيازات
  - فصل-الامتيازات-بين-العمليات
  - المصادقة-متعددة-العوامل
  - الدفاع-المتعمق
  - الوساطة-الكاملة
  - مسار-التدقيق
  - التحكم-في-الوصول-القائم-على-الأدوار
  - نقطة-إنفاذ-السياسات
---
# فصل الامتيازات

## ملخص

يجعل فصل الامتيازات فعلًا حساسًا معتمدًا على شرطين مستقلين أو أكثر بدلًا من واحد. يحتاج الاسترداد الكبير موافقًا ثانيًا، ويحتاج مفتاح الإنتاج حصصًا من عدة أمناء، ويحتاج الدمج في الفرع الرئيسي مراجعًا ليس المؤلف. ولأن الشروط يحملها أطراف مختلفون، لم تعد كلمة مرور مسروقة واحدة، أو نقرة مهملة واحدة، أو مطّلع غير أمين واحد كافية لإحداث الضرر.

## أسماء أخرى

قاعدة الشخصين (Two-person rule)، والتحكم المزدوج (dual control)، ومبدأ العيون الأربع (four-eyes principle). ويقول المدققون عادةً «فصل المهام» ([separation of duties](https://en.wikipedia.org/wiki/Separation_of_duties)) حين يطبقون الفكرة نفسها على عمليات العمل، والنسخة العسكرية [قاعدة الرجلين](https://en.wikipedia.org/wiki/Two-man_rule) المستخدمة للأسلحة النووية.

## الغرض

ضمان ألا يكفي مفتاح، أو شخص، أو برنامج، أو اعتماد منفرد لأداء فعل يكون سوء استخدامه مكلفًا، حتى يتطلب اختراق النظام اصطفاف إخفاقات مستقلة في الوقت نفسه.

## المشكلة

تخيّل وحدة تحكم الدعم لبائع تجزئة إلكتروني. يستطيع وكلاء الدعم إصدار الاستردادات، وهذا معقول: معظم الاستردادات صغيرة، وإجبار العملاء على الانتظار يزعجهم. يكتشف أحد الوكلاء أن لا شيء يمنعه من استرداد طلب بـ4,000 دولار إلى بطاقة يتحكم فيها، وتعليم التذكرة محلولة، والمضي. لا يلاحظ أحد لثلاثة أشهر. وحين تسوّي المالية الأرقام أخيرًا، يُظهر سجل التدقيق أن الحساب نفسه طلب كل الاستردادات، وبررها، ونفذها.

تستطيع إصلاح هذا بـ[مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/) بسحب حقوق الاسترداد من الوكلاء، لكن حينها ينتظر كل استرداد كبير مشروع مديرًا، ويصبح المدير نقطة ثقة واحدة مثقلة. فيصبح حساب مدير مصطاد أثمن لمهاجم من أي وقت مضى.

وصف Jerome Saltzer وMichael Schroeder المخرج عام 1975: «آلية الحماية التي تتطلب مفتاحين لفتحها أمتن وأكثر مرونة من التي تسمح بالوصول لمقدّم مفتاح واحد فقط». ومنطقهما أنه بمجرد أن يحمل المفتاحين أطراف مختلفون، «لا يكفي حادث، أو خداع، أو خيانة ثقة منفردة لاختراق المعلومات المحمية». لا يزال الوكيل يستطيع بدء الاسترداد. ويجب أن يوافق شخص ثانٍ، لم يبدأه، على الاسترداد نفسه بالضبط قبل أن تتحرك الأموال.

## السياق والقوى المؤثرة

- **بعض الأفعال نادرة ومكلف الخطأ فيها.** يستحق نقل الأموال، وحذف بيانات العملاء، وتدوير مفاتيح الجذر، والنشر إلى الإنتاج كلها مراسم أكثر من قراءة لوحة معلومات.
- **يتشابه المطّلعون والاعتمادات المسروقة.** بمجرد أن يملك مهاجم جلسة صالحة، ينجح كل فحص بمفتاح واحد. والمفتاح الثاني المستقل يرفع العتبة.
- **يكلف الاحتكاك مالًا حقيقيًا.** تؤخر كل موافقة إضافية العمل. وإن احتاج كل فعل شخصين، يوافق الناس دون نظر.
- **يجب أن تكون المفاتيح مستقلة حقًا.** موافقتان من شخص واحد، أو «شخصان» يقف خلفهما حساب مشترك واحد، تعطيك كلفة النمط بلا أي من فائدته.
- **تتقادم الموافقات.** الزميل الذي وافق على استرداد 40 دولارًا لم يوافق على استرداد 4,000 دولار، والمدير الذي وافق يوم الاثنين ربما غادر الشركة بحلول الجمعة.
- **المتواطئون موجودون.** يوقف مفتاحان فاعلًا سيئًا واحدًا، لا اثنين يتعاونان. يرفع النمط كلفة الإساءة؛ ولا يجعلها مستحيلة.

## الحل

حدد الأفعال التي قد يسبب فيها طرف مخترق واحد ضررًا جسيمًا. ولكلٍّ منها، عرّف سياسة تسمّي الشروط المستقلة المطلوبة ومن يجوز له تقديمها. ثم افرض تلك السياسة عند النقطة التي ينفّذ فيها الفعل، لا في واجهة المستخدم فقط.

المشاركون:

- **الطالب**: الطرف الذي يقترح الفعل. والطلب المفتاح الأول.
- **الموافقون**: أطراف يقدمون المفاتيح الإضافية. يجب أن يكونوا متميزين عن الطالب وعن بعضهم، ويجب أن يحملوا الدور الصحيح لحظة تشغيل الفعل.
- **الفعل المعلق**: سجل غير قابل للتغيير لما اقتُرح بالضبط، بخلاصة ترتبط بها الموافقات، فلا يستطيع أحد تغيير المبلغ بعد الموافقة.
- **بوابة التحكم المزدوج**: المكوّن الذي يسجّل الطلبات والموافقات، ويفحص السياسة، وينفذ الفعل مرة واحدة فقط.
- **مسار التدقيق**: سجل إلحاقي فقط لمن طلب، ومن وافق، وما الذي عمل، فيكون الفصل مرئيًا بعد الحدث.

لا يلزم أن تكون «المفاتيح» أناسًا. يلاحظ Saltzer وSchroeder أن المبدأ ينطبق «على أي موقف يجب فيه استيفاء شرطين أو أكثر قبل السماح بالوصول». والنشر الذي يحتاج كلًّا من توقيع بناء ناجح وموافقة بشرية، أو السر الذي يحتاج حصصًا من ثلاثة من خمسة أمناء، هما أيضًا فصل امتيازات.

أبقِ هذا النمط متميزًا عن جيرانه. يقسم [فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/) برنامجًا إلى عمليات بامتيازات مختلفة، فلا تستطيع علة في المحلل مس المفتاح الخاص؛ وهو يتعلق ببنية الكود، لا باشتراط عدة موافقات مستقلة. وتطلب [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/) من شخص واحد عدة براهين على الهوية؛ تجعل الانتحال أصعب لكنها لا تزال تدع ذلك الشخص الواحد يتصرف وحده. ويطلب فصل الامتيازات عدة أطراف.

## البنية

```mermaid
sequenceDiagram
    participant Agent as Requester (agent)
    participant Gate as Dual-control gate
    participant Lead as Approver (finance)
    participant Pay as Payments API
    participant Log as Audit trail
    Agent->>Gate: request(refund)
    Gate->>Log: requested, digest D
    Gate-->>Lead: notify pending action
    Lead->>Gate: approve(id, digest D)
    Gate->>Gate: check distinct, role, digest, MFA
    Gate->>Log: approved by Lead
    Agent->>Gate: execute(id)
    Gate->>Gate: re-check policy at execution time
    Gate->>Pay: refund(payload)
    Gate->>Log: executed
```

يقترح الطالب فعلًا وتجمّده البوابة، حاسبة خلاصة للحمولة. ويرى الموافق الحمولة نفسها ويوافق على تلك الخلاصة، لا على معرّف فعل قد يشير لاحقًا إلى شيء آخر. وعند التنفيذ، تفحص البوابة السياسة مجددًا، لأن الأدوار قد تُلغى بين الموافقة والتنفيذ، ثم تشغّل الفعل مرة واحدة.

## مثال

تحمي هذه البوابة الاستردادات الكبيرة في وحدة تحكم دعم. تمر الاستردادات تحت 500 دولار مباشرة؛ وتحتاج الأكبر موافقًا من المالية ليس الطالب واجتاز المصادقة متعددة العوامل مؤخرًا.

```typescript
import { createHash, randomUUID } from "node:crypto";

type Role = "support-agent" | "finance-approver";

export interface Principal {
  id: string;
  roles: ReadonlySet<Role>;
  lastMfaAt?: Date;
}

export interface PrincipalDirectory {
  lookup(id: string): Promise<Principal | undefined>;
}

export interface AuditLog {
  record(event: { actionId: string; type: string; actor: string; detail?: string }): Promise<void>;
}

interface Approval {
  approverId: string;
  approvedAt: Date;
  payloadDigest: string;
}

type ActionStatus = "pending" | "executed" | "failed" | "expired";

export interface PendingAction<T> {
  readonly id: string;
  readonly payload: Readonly<T>;
  readonly payloadDigest: string;
  readonly requestedBy: string;
  readonly requestedAt: Date;
  approvals: Approval[];
  status: ActionStatus;
}

export interface DualControlPolicy {
  requiredApprovals: number; // approvals in addition to the requester
  approverRole: Role;
  maxAgeMs: number;          // pending actions expire
  mfaFreshnessMs: number;    // approvers must have passed MFA recently
}

export class DualControlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DualControlError";
  }
}

function digestOf(payload: object): string {
  // Sorted keys give a stable encoding for flat payloads.
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash("sha256").update(canonical).digest("hex");
}

export class DualControlGate<T extends object> {
  private readonly actions = new Map<string, PendingAction<T>>();

  constructor(
    private readonly policy: DualControlPolicy,
    private readonly directory: PrincipalDirectory,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async request(requester: Principal, payload: T): Promise<PendingAction<T>> {
    const frozen = Object.freeze(structuredClone(payload));
    const action: PendingAction<T> = {
      id: randomUUID(),
      payload: frozen,
      payloadDigest: digestOf(frozen),
      requestedBy: requester.id,
      requestedAt: this.now(),
      approvals: [],
      status: "pending",
    };
    this.actions.set(action.id, action);
    await this.audit.record({ actionId: action.id, type: "requested", actor: requester.id, detail: action.payloadDigest });
    return action;
  }

  async approve(actionId: string, approver: Principal, digestShownToApprover: string): Promise<void> {
    const action = this.pending(actionId);
    if (approver.id === action.requestedBy) throw new DualControlError("You cannot approve your own request.");
    if (!approver.roles.has(this.policy.approverRole)) throw new DualControlError("Approver lacks the required role.");
    if (action.approvals.some((a) => a.approverId === approver.id)) throw new DualControlError("Already approved by this person.");
    if (digestShownToApprover !== action.payloadDigest) throw new DualControlError("The request changed since you reviewed it.");
    if (!approver.lastMfaAt || this.now().getTime() - approver.lastMfaAt.getTime() > this.policy.mfaFreshnessMs) {
      throw new DualControlError("Re-authenticate with MFA before approving.");
    }
    action.approvals.push({ approverId: approver.id, approvedAt: this.now(), payloadDigest: action.payloadDigest });
    await this.audit.record({ actionId, type: "approved", actor: approver.id });
  }

  async execute(actionId: string, executor: Principal, run: (payload: Readonly<T>) => Promise<void>): Promise<void> {
    const action = this.pending(actionId);
    const valid = new Set<string>();
    for (const approval of action.approvals) {
      // Re-check at execution time: roles can be revoked after approval.
      const current = await this.directory.lookup(approval.approverId);
      if (
        current?.roles.has(this.policy.approverRole) &&
        current.id !== action.requestedBy &&
        approval.payloadDigest === action.payloadDigest
      ) {
        valid.add(current.id);
      }
    }
    if (valid.size < this.policy.requiredApprovals) {
      throw new DualControlError(`Needs ${this.policy.requiredApprovals} approvals, has ${valid.size}.`);
    }
    action.status = "executed"; // claim before running so a double click cannot run it twice
    try {
      await run(action.payload);
      await this.audit.record({ actionId, type: "executed", actor: executor.id });
    } catch (error) {
      action.status = "failed";
      await this.audit.record({ actionId, type: "failed", actor: executor.id, detail: String(error) });
      throw error;
    }
  }

  private pending(actionId: string): PendingAction<T> {
    const action = this.actions.get(actionId);
    if (!action) throw new DualControlError("Unknown action.");
    if (action.status !== "pending") throw new DualControlError(`Action is ${action.status}.`);
    if (this.now().getTime() - action.requestedAt.getTime() > this.policy.maxAgeMs) {
      action.status = "expired";
      throw new DualControlError("Action expired; submit it again.");
    }
    return action;
  }
}
```

إليك البوابة موصولة بتدفق الاسترداد. تبقي العتبة الاستردادات اليومية سريعة وتحفظ المفتاح الثاني للحالات المهمة.

```typescript
interface RefundRequest {
  orderId: string;
  amountCents: number;
  currency: string;
  reason: string;
}

declare const directory: PrincipalDirectory;
declare const auditLog: AuditLog;
declare const payments: { refund(request: Readonly<RefundRequest>): Promise<void> };
declare function notifyFinance(actionId: string, digest: string): Promise<void>;

const LARGE_REFUND_CENTS = 50_000;

const largeRefunds = new DualControlGate<RefundRequest>(
  { requiredApprovals: 1, approverRole: "finance-approver", maxAgeMs: 24 * 60 * 60 * 1000, mfaFreshnessMs: 15 * 60 * 1000 },
  directory,
  auditLog,
);

export async function requestRefund(agent: Principal, refund: RefundRequest): Promise<string> {
  if (refund.amountCents < LARGE_REFUND_CENTS) {
    await payments.refund(refund);
    return "refunded";
  }
  const action = await largeRefunds.request(agent, refund);
  await notifyFinance(action.id, action.payloadDigest);
  return `awaiting approval (${action.id})`;
}

// Called from the finance reviewer's session after they have read the refund details.
export async function approveAndRun(reviewer: Principal, actionId: string, digestOnScreen: string): Promise<void> {
  await largeRefunds.approve(actionId, reviewer, digestOnScreen);
  await largeRefunds.execute(actionId, reviewer, (refund) => payments.refund(refund));
}
```

ثلاث تفاصيل تحمل الأمن. ترتبط الموافقة بخلاصة للحمولة، فلا يستطيع الطالب تغيير المبلغ بعد الموافقة. ولا يمكن أبدًا أن يُحسب الطالب موافقًا. وتعيد البوابة قراءة أدوار الموافق وقت التنفيذ، وهذه [الوساطة الكاملة](../الوساطة-الكاملة/) مطبقة على الموافقة نفسها. وفي الإنتاج تعيش الأفعال المعلقة في قاعدة بيانات بقيد تفرد أو تحديث مشروط على عمود الحالة، فلا يستطيع خادمان تنفيذ الفعل نفسه.

## متى تستخدمه

- للأفعال التي تنقل الأموال، أو تمنح الوصول، أو تدمر البيانات فوق عتبة ذات معنى.
- لتغييرات أنظمة الإنتاج: عمليات النشر، وتغييرات البنية التحتية، وترحيلات قواعد البيانات، وأعلام الميزات التي تمس الفوترة.
- لإدارة أسرار الجذر، ومفاتيح التوقيع، وحسابات كسر الزجاج.
- للعمليات المنظمة حيث يتوقع المدققون فصل المهام، مثل المدفوعات، والرواتب، والتقارير المالية.
- لأي عملية قد يسبب فيها مطّلع أو جلسة مسروقة منفردة ضررًا لا تستطيع التراجع عنه.

## متى لا تستخدمه

- للأفعال الروتينية، والقابلة للتراجع، ومنخفضة القيمة. موافق ثانٍ لاسترداد بـ5 دولارات يعلّم الناس النقر على «وافق» عميانًا.
- للفرق الأصغر من أن يكون لديها شخصان مستقلان لكل مناوبة. القاعدة التي تحجب مهندس المناوبة الوحيد في الثالثة صباحًا ستُتجاوز، والتجاوز سيكون أسوأ من عدم وجود قاعدة.
- بديلًا عن المصادقة أو التفويض. موافقتان من جلستين غير متحقق منهما تخمينان.
- للأفعال الحرجة زمنيًا للسلامة، مثل إيقاف مهمة جامحة، حيث يجب أن يستطيع شخص واحد التصرف فورًا. استخدم مسار كسر الزجاج بإنذارات صاخبة ومراجعة لاحقة بدلًا من ذلك.
- حين ينتهي المفتاحان عمليًا تحت تحكم الطرف نفسه، مثل فريق يوافق أعضاؤه روتينيًا على عمل بعضهم دون قراءته.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يستطيع حساب مخترق أو مطّلع منفرد إكمال الفعل | يضيف كمونًا إلى كل فعل محمي |
| يجعل التواطؤ ضروريًا، وهو أصعب وأكثر قابلية للكشف | تعطي الموافقات الشكلية إحساسًا زائفًا بالأمان |
| ينشئ مسار تدقيق طبيعيًا لمن وافق على ماذا | يحتاج عددًا كافيًا من الأشخاص المستقلين بالأدوار الصحيحة |
| يلتقط الأخطاء الصادقة، لا الخبث فقط | تضيف سير عمل الموافقة حالة، وانتهاءً، وحالات حدية للاختبار |
| يستوفي متطلبات فصل المهام التنظيمية | لا يزال طرفان متواطئان يهزمانه |

التوتر المحوري بين الضمان والإنتاجية. يقلل كل مفتاح إضافي فرصة أن يسبب إخفاق واحد ضررًا، ويبطئ كل مفتاح إضافي الناس الذين يؤدون عملًا مشروعًا. وإن كان المفتاح الثاني رخيص الإعطاء، يعطيه الناس دون تفكير، ويتحلل النمط إلى مسرحية. أنفق المفتاح الثاني فقط حيث يكون الجانب السلبي كبيرًا، واجعل الموافق يرى بالضبط ما يوافق عليه، وأبقِ الحجم منخفضًا بما يكفي لأن تحصل كل موافقة على انتباه حقيقي.

## ملاحظات التنفيذ

- **اربط الموافقات بالمحتوى.** وافق على خلاصة الحمولة الدقيقة، لا على رقم تذكرة. وأرِ الموافق الحمولة المفكوكة، لا ملخصًا كتبه الطالب.
- **افرض على الخادم.** إخفاء زر «نفّذ» ليس فرضًا. ينتمي الفحص إلى حيث يحدث الأثر الجانبي، عادةً خلف [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/).
- **افحص الاستقلالية جيدًا.** ارفض الموافقة الذاتية، والموافقات المكررة، وحسابات الخدمة التي يتشاركها عدة أشخاص. وإن كان دليلك يعرف خطوط التبعية، ففكّر في رفض موافقات المرؤوسين المباشرين للطالب.
- **اجعل الموافقات تنتهي.** ينبغي إعادة تقديم الفعل المعلق الذي ينتظر الموافقة أسابيع.
- **استخدم العتبات والأدوار.** يعرّف [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/) من يستطيع تقديم كل مفتاح؛ وتقرر العتبة متى يُحتاج المفتاح الثاني أصلًا.
- **قسّم الأسرار تشفيريًا حين يكون الناس هم المفاتيح.** يتيح [مشاركة الأسرار لشامير](https://en.wikipedia.org/wiki/Shamir%27s_secret_sharing) لأي k من n أمناء إعادة بناء مفتاح بينما لا يعرف الأقل منهم شيئًا.
- **راقب إشارات التواطؤ.** الأزواج الذين يوافقون دائمًا على بعضهم، والموافقات بعد الطلبات بثوانٍ، والموافقات خارج ساعات العمل تستحق المراجعة في [مسار التدقيق](../مسار-التدقيق/).
- **اختبر المسارات السلبية.** ينبغي أن يكون لكلٍّ من الموافقة الذاتية، والحمولة المتغيرة، والموافق الملغى، والطلب المنتهي، والتنفيذ المتزامن اختبار.

## استخدامات معروفة

- تقدم منصات استضافة الكود مثل GitHub فروعًا محمية تتطلب مراجعات موافقة قبل الدمج، ولا يستطيع مؤلف طلب السحب الموافقة عليه.
- يستخدم الختم الافتراضي في HashiCorp Vault مشاركة الأسرار لشامير، فيجب أن يقدم عدة حاملي مفاتيح حصص مفتاح فك الختم قبل فك ختم Vault مختوم.
- تتطلب مراسم توقيع مفتاح الجذر لـDNSSEC التي تديرها IANA حضور عدة ممثلين موثوقين للمجتمع وموظفين قبل استخدام مفتاح الجذر.
- استخدمت الأنظمة المصرفية التحكم المزدوج للحوالات البرقية والوصول إلى الخزائن لعقود، وصناديق الأمانات المصرفية التي تحتاج مفتاح العميل ومفتاح البنك معًا هي المثال الذي استخدمه Saltzer وSchroeder.
- تستخدم أنظمة القيادة النووية قاعدة الرجلين، التي تذكرها ورقة 1975 أيضًا.

## أنماط ذات صلة

- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يعطي كل طرف أقل ما يمكن؛ ثم يتطلب فصل الامتيازات عدة أطراف للأفعال الأخطر.
- [فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/): فكرة مختلفة باسم مشابه، تقسم برنامجًا إلى عمليات بامتيازات مختلفة.
- [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/): عدة براهين من شخص واحد؛ مطلوبة كثيرًا من الموافقين، لكنها ليست بديلًا عن شخص ثانٍ.
- [الدفاع المتعمق](../الدفاع-المتعمق/): يرصّ ضوابط مستقلة؛ وفصل الامتيازات طبقة واحدة للأفعال عالية القيمة.
- [الوساطة الكاملة](../الوساطة-الكاملة/): تبقي إعادة فحص السلطة وقت التنفيذ الموافقات أمينة.
- [مسار التدقيق](../مسار-التدقيق/): يسجّل من حمل كل مفتاح، ما يجعل التواطؤ قابلًا للكشف.
- [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/): يعرّف من يجوز له الطلب ومن يجوز له الموافقة.
- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): حيث يُفرض فحص المفاتيح المتعددة.

## المراجع وقراءات إضافية

- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. يسرد القسم I.A.3 فصل الامتيازات بين مبادئ التصميم الثمانية. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- ويكيبيديا، «Saltzer and Schroeder's design principles». <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Ross Anderson، *Security Engineering: A Guide to Building Dependable Distributed Systems*، الطبعة الثالثة، Wiley، 2020. يغطي التحكم المزدوج في المصارف وقاعدة الشخصين. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Matt Bishop، *Computer Security: Art and Science*، الطبعة الثانية، Addison-Wesley، 2018.
- Richard E. Smith، «A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles»، *IEEE Security & Privacy*، المجلد 10، العدد 6، 2012.
- NIST، *Security and Privacy Controls for Information Systems and Organizations*، Special Publication 800-53 المراجعة 5، 2020، الضابط AC-5، «Separation of Duties».
- Niels Provos وMarkus Friedl وPeter Honeyman، «Preventing Privilege Escalation»، 12th USENIX Security Symposium، 2003. أصل فصل الامتيازات بين العمليات، مفيد للمقارنة. <https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- توثيق GitHub، «About protected branches». <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
- HashiCorp، «Seal/Unseal»، توثيق Vault. <https://developer.hashicorp.com/vault/docs/concepts/seal>
- ويكيبيديا، «Two-man rule». <https://en.wikipedia.org/wiki/Two-man_rule>
