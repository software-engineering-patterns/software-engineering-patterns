---
title: اللغة المشتركة
slug: اللغة-المشتركة
category: domain-driven-design
kind: pattern
summary: ابنِ مفردات مشتركة دقيقة واحدة مع خبراء النطاق واستخدمها في كل مكان، في المحادثة، والمستندات، والاختبارات، والكود.
aliases:
  - اللغة المشتركة
  - لغة النطاق
  - اللغة الموحّدة
  - Ubiquitous Language
  - Domain Language
  - Shared Language
tags:
  - domain-modeling
  - collaboration
  - naming
  - strategic-design
related:
  - السياق-المحدود
  - خريطة-السياقات
  - نموذج-النطاق
  - الواجهة-الكاشفة-عن-النية
  - عصف-الأحداث
  - كائن-القيمة
  - طبقة-مكافحة-الفساد
  - النطاق-الأساسي
---
# اللغة المشتركة

## ملخص

اللغة المشتركة مفردات يبنيها المطورون وخبراء النطاق معًا ثم يستخدمونها بلا ترجمة: في الاجتماعات، وفي التذاكر، وفي أسماء الاختبارات، وفي أسماء الأصناف، والدوال، والأحداث. وحين تتغير كلمة في المحادثة، تتغير في الكود، وحين يحتاج الكود مفهومًا جديدًا، يجد الفريق الكلمة له مع الخبراء. واللغة محصورة في [السياق المحدود](../السياق-المحدود/) واحد، يكون فيه لكل مصطلح معنى واحد بالضبط.

## أسماء أخرى

لغة النطاق (Domain Language)، واللغة الموحّدة (Shared Language). قدّم Eric Evans الاسم في *Domain-Driven Design* (2003)؛ وتسميها بعض الفرق ببساطة «المسرد»، مع أن المسرد ليس إلا أداة واحدة من أدوات اللغة، لا اللغة نفسها.

## الغرض

إزالة طبقة الترجمة بين طريقة حديث العمل عن عمله وطريقة نمذجة البرمجيات له، حتى تظهر سوء الفهم مبكرًا، ويبقى النموذج صادقًا، ويستطيع الناس الذين يعرفون النطاق أفضل قراءة الكود والطعن فيه.

## المشكلة

تخيّل فريقًا يبني برمجيات جدولة لشبكة من عيادات العلاج الطبيعي. يتحدث مديرو العيادات عن *المواعيد*، و*الحجوزات*، و*عدم الحضور*، و*الإلغاءات المتأخرة*، و*قائمة الانتظار*. ويتحدث المطورون عن *الخانات*، و*السجلات*، وعمود *status* بقيم من 0 إلى 6. ويكتب مالك المنتج التذاكر بلهجة ثالثة: «حين يلغي المستخدم الخانة خلال 24 ساعة، اضبط العلم حتى تلتقطه الفوترة».

تحتاج كل محادثة مترجمًا. يقول مدير: «عدم الحضور بعد إعادة جدولة متأخرة لا يزال يُعد إلغاءً متأخرًا للرسوم»، ويجب أن يعيّن مطور ذلك إلى «الحالة 4 بعد الحالة 2 مع `modifiedAt` خلال 24 ساعة من `slotStart`». وبعض تلك الترجمات خاطئ، ولا يلاحظ أحد لأن المديرين لا يستطيعون قراءة الكود والمطورين لا يفهمون السياسة تمامًا. وتظهر العلة بعد ثلاثة أشهر مريضًا محاسبًا مرتين.

والأسوأ، تنجرف كلمات المطورين بعيدًا عن الواقع. تعني «الخانة» في الكود فترة مفتوحة في تقويم معالج وموعدًا محجوزًا كليهما، حسب `patientId` قابل للفراغ. وحين يطلب العمل جلسات جماعية، حيث تحمل فترة واحدة عدة مرضى، لا يوجد مكان نظيف لوضع التغيير، لأن الكود لم يملك قط مفهوم الموعد متميزًا عن الإتاحة. بُني النموذج على مفردات لم يستخدمها النطاق قط، فلا يستطيع النمو كما ينمو النطاق.

هذه هي المشكلة التي تعالجها اللغة المشتركة: مجموعتان من الأذكياء لا تفهم إحداهما الأخرى تمامًا، وقاعدة كود تشفّر سوء الفهم.

## السياق والقوى المؤثرة

- **يفكر خبراء النطاق والمطورون بشكل مختلف.** يعرف الخبراء القواعد، والاستثناءات، والتاريخ؛ ويعرف المطورون ما تستطيع البرمجيات فعله. ولا تستطيع أي من المجموعتين إنتاج نموذج جيد وحدها.
- **الترجمة تفقد.** كلما أُعيد صياغة مفهوم بكلمات أخرى، تسقط الفروق الدقيقة. وعدة ترجمات في سلسلة تفقد الكثير.
- **اللغة الطبيعية ملتبسة.** قد تعني الكلمة نفسها ([تعدد المعاني](https://en.wikipedia.org/wiki/Polysemy)) أشياء مختلفة للمبيعات، والفوترة، والعمليات. و«العميل» و«الحساب» و«الطلب» سيئة السمعة.
- **الكود هو السلطة النهائية.** أيًّا كان ما تقوله المستندات، يفعل النظام قيد التشغيل ما يقوله الكود. وإن استخدم الكود كلمات مختلفة، يفوز معنى الكود افتراضيًا.
- **يجب أن تتطور اللغة.** مع تعلم الفريق، يجد كلمات أفضل وتمييزات أحدّ. والمفردات المجمدة تجمّد النموذج.
- **الدقة تكلّف جهدًا.** الاتفاق على ما يعنيه «نشط»، وتسمية الحالات الأخرى، يتطلب محادثات غير مريحة. وتخطيها أرخص اليوم وأغلى لاحقًا.

## الحل

اجعل النموذج العمود الفقري للغة يستخدمها الفريق كله، بمن فيهم الخبراء، لكل شيء يخص النظام. وصياغة Evans أن على الفريق الالتزام بممارسة تلك اللغة بلا هوادة في كل تواصل داخل الفريق وفي الكود.

عمليًا يعني ذلك:

- **تأتي الأسماء في الكود من النطاق.** تستخدم الأصناف، والدوال، والأحداث، والوحدات، وجداول قاعدة البيانات حيث أمكن، وأسماء الاختبارات المصطلحات التي يستخدمها الخبراء. إن قال الخبراء «أعد الجدولة»، فالدالة `reschedule`، لا `updateSlot`.
- **تحصل المفاهيم الجديدة على كلمات جديدة، متفق عليها مع الخبراء.** حين يكتشف المطورون تمييزًا لم يسمّه النطاق (مثلًا، الفرق بين الإتاحة والموعد)، يعملون على اسم مع الخبراء بدلًا من اختراع اسم خاص.
- **تغيير اللغة يعني تغيير النموذج.** إن بدأ الخبراء يقولون «جلسة» بدلًا من «موعد» لأن الجلسات الجماعية وصلت، فذلك تغيير نموذج، ويُعاد هيكلة الكود ليطابق.
- **الالتباس إشارة.** حين يعني مصطلح شيئين، إما قسّمه إلى مصطلحين أو أدرك أنك تعبر إلى [السياق المحدود](../السياق-المحدود/) آخر.
- **تحدّث بالنموذج بصوت عالٍ.** يوصي Evans بالمرور على السيناريوهات بمصطلحات النموذج: «حين لا يحضر مريض موعدًا معاد الجدولة، تنطبق رسوم الإلغاء المتأخر». والجمل المحرجة تكشف النماذج المحرجة.

المشاركون:

- **خبراء النطاق**: الناس الذين يؤدون العمل أو يملكونه، ويحكمون فيما تعنيه الكلمات.
- **المطورون**: الذين يحوّلون اللغة إلى [نموذج النطاق](../نموذج-النطاق/) ويكشفون فجواتها.
- **النموذج وكوده**: الصورة القابلة للتنفيذ من اللغة.
- **الأدوات الداعمة**: مسرد قصير، ومخططات، وأمثلة سيناريوهات، واختبارات قبول مكتوبة باللغة. تدعم اللغة؛ ولا تحل محل التحدث بها.

## البنية

```mermaid
flowchart LR
    Experts[Domain experts] -- "scenarios, rules, terms" --> Talk((Shared conversations))
    Devs[Developers] -- "questions, model sketches" --> Talk
    Talk --> Lang[Ubiquitous Language]
    Lang --> Code[Model and code names]
    Lang --> Tests[Tests and examples]
    Lang --> Docs[Glossary and diagrams]
    Code -- "awkward names reveal gaps" --> Talk
    Tests -- "failing scenarios refine terms" --> Talk
```

تولد اللغة في المحادثة بين الخبراء والمطورين، كثيرًا خلال ورش عمل مثل [عصف الأحداث](../عصف-الأحداث/). وتتدفق إلى الكود، والاختبارات، والمستندات. والاحتكاك في الكود (اسم دالة لا تستطيع شرحه لخبير، أو سيناريو اختبار يعترض عليه الخبير) يغذي المحادثة عائدًا، فتنقح اللغة. ولا تنتهي الحلقة فعلًا أبدًا؛ تتباطأ مع نضج النموذج.

## مثال

إليك كود الجدولة قبل أن يعتمد الفريق مفردات الخبراء. يعمل، لكن لا يستطيع أي مدير عيادة فحصه.

```typescript
// Before: developer vocabulary
interface Slot {
  id: string;
  therapistId: string;
  start: Date;
  patientId: string | null;
  status: number; // 0 open, 1 booked, 2 moved, 3 canceled, 4 noshow, 5 done, 6 late
}

function updateSlot(slot: Slot, newStatus: number, now: Date): Slot {
  const hoursBefore = (slot.start.getTime() - now.getTime()) / 3_600_000;
  if (newStatus === 3 && hoursBefore < 24) return { ...slot, status: 6 };
  return { ...slot, status: newStatus };
}
```

بعد عدة جلسات مع مديري العيادات، اتفق الفريق على هذه المصطلحات: *نافذة الإتاحة* وقت يعرضه معالج؛ و*الموعد* حجز مريض في ذلك الوقت؛ ويمكن أن يكون الموعد *محجوزًا*، أو *معاد الجدولة*، أو *ملغى*، أو *محضورًا*، أو *عدم حضور*؛ والإلغاء قبل أقل من 24 ساعة من البداية *إلغاء متأخر*، يترتب عليه *رسوم إلغاء متأخر*. والكود الآن يقول ذلك بالضبط.

```typescript
type AppointmentId = string & { readonly __brand: "AppointmentId" };
type PatientId = string & { readonly __brand: "PatientId" };
type TherapistId = string & { readonly __brand: "TherapistId" };

type AppointmentStatus = "booked" | "canceled" | "lateCanceled" | "attended" | "noShow";

export type AppointmentEvent =
  | { type: "AppointmentRescheduled"; appointmentId: AppointmentId; from: Date; to: Date }
  | { type: "AppointmentCanceled"; appointmentId: AppointmentId; late: boolean }
  | { type: "PatientMarkedNoShow"; appointmentId: AppointmentId }
  | { type: "LateCancellationFeeIncurred"; appointmentId: AppointmentId; patientId: PatientId };

export class CancellationPolicy {
  constructor(private readonly lateWindowHours = 24) {}

  isLateCancellation(startsAt: Date, canceledAt: Date): boolean {
    const hoursNotice = (startsAt.getTime() - canceledAt.getTime()) / 3_600_000;
    return hoursNotice < this.lateWindowHours;
  }
}

export class Appointment {
  private status: AppointmentStatus = "booked";
  private wasRescheduledLate = false;

  constructor(
    readonly id: AppointmentId,
    readonly patientId: PatientId,
    readonly therapistId: TherapistId,
    private startsAt: Date,
  ) {}

  reschedule(to: Date, at: Date, policy: CancellationPolicy): AppointmentEvent[] {
    this.ensureStillBooked();
    const from = this.startsAt;
    this.wasRescheduledLate = policy.isLateCancellation(from, at);
    this.startsAt = to;
    return [{ type: "AppointmentRescheduled", appointmentId: this.id, from, to }];
  }

  cancel(at: Date, policy: CancellationPolicy): AppointmentEvent[] {
    this.ensureStillBooked();
    const late = policy.isLateCancellation(this.startsAt, at);
    this.status = late ? "lateCanceled" : "canceled";
    const events: AppointmentEvent[] = [{ type: "AppointmentCanceled", appointmentId: this.id, late }];
    if (late) events.push(this.lateCancellationFee());
    return events;
  }

  markNoShow(): AppointmentEvent[] {
    this.ensureStillBooked();
    this.status = "noShow";
    const events: AppointmentEvent[] = [{ type: "PatientMarkedNoShow", appointmentId: this.id }];
    // Clinic rule: a no-show after a late reschedule is charged like a late cancellation.
    if (this.wasRescheduledLate) events.push(this.lateCancellationFee());
    return events;
  }

  get currentStatus(): AppointmentStatus {
    return this.status;
  }

  private lateCancellationFee(): AppointmentEvent {
    return { type: "LateCancellationFeeIncurred", appointmentId: this.id, patientId: this.patientId };
  }

  private ensureStillBooked(): void {
    if (this.status !== "booked") {
      throw new Error(`Appointment ${this.id} is ${this.status}, not booked`);
    }
  }
}
```

تُقرأ الاختبارات كجمل المدير نفسه، فتستطيع المرور عليها معًا والسؤال: «هل هذا صحيح؟»

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const policy = new CancellationPolicy();
const at = (iso: string) => new Date(iso);

test("a no-show after a late reschedule incurs the late-cancellation fee", () => {
  const appointment = new Appointment(
    "apt-17" as AppointmentId, "pat-4" as PatientId, "thr-2" as TherapistId,
    at("2026-03-10T09:00:00Z"),
  );
  appointment.reschedule(at("2026-03-11T09:00:00Z"), at("2026-03-09T18:00:00Z"), policy);

  const events = appointment.markNoShow();

  assert.deepEqual(events.map((e) => e.type), ["PatientMarkedNoShow", "LateCancellationFeeIncurred"]);
});

test("canceling two days ahead is not a late cancellation", () => {
  const appointment = new Appointment(
    "apt-18" as AppointmentId, "pat-4" as PatientId, "thr-2" as TherapistId,
    at("2026-03-12T09:00:00Z"),
  );
  appointment.cancel(at("2026-03-10T08:00:00Z"), policy);
  assert.equal(appointment.currentStatus, "canceled");
});
```

انظر ما تغيّر. صارت الأرقام السحرية حالات مسماة يعرفها الخبراء. وصارت قاعدة كانت تعيش في رأس أحدهم («عدم الحضور بعد إعادة جدولة متأخرة يُعد إلغاءً متأخرًا») سطر كود مرئيًا بكلمات الخبراء. وتُسمى الأحداث بصيغة الماضي كما يصف موظفو العيادة ما حدث، ما يجعلها [حدث النطاق](../حدث-النطاق/) طبيعية. وفكرة نافذة الإتاحة المنفصلة صارت حرة لتُنمذج وحدها، وهذا بالضبط ما ستحتاجه الجلسات الجماعية.

## متى تستخدمه

- حين تبني [نموذج النطاق](../نموذج-النطاق/) لنطاق بقواعد حقيقية وخبراء حقيقيين، حيث الخطأ في القواعد مكلف.
- حين يظل المطورون والعمل يسيئون فهم بعضهم، أو ترجع العلل إلى متطلب «فهمه الجميع بشكل مختلف».
- حين تظل مراجعة الكود تتعثر عند «ماذا يعني هذا العلم فعلًا؟».
- حين تبدأ عمل التصميم الموجه بالنطاق (DDD): اللغة تأتي أولًا، وتُبنى الأنماط التكتيكية عليها.
- حين تستخدم عدة فرق أو أقسام الكلمات نفسها بمعانٍ مختلفة، وتحتاج اكتشاف أين تقع الحدود.

## متى لا تستخدمه

- للبرمجيات التقنية خالصًا بلا نطاق عمل يُذكر (مكتبة ضغط، أو مشغّل جهاز). استخدم مفردات تقنية دقيقة بدلًا من ذلك؛ فلا خبراء نطاق للتوافق معهم.
- لتطبيقات CRUD البسيطة (الإنشاء، والقراءة، والتحديث، والحذف) حيث نموذج البيانات هو النطاق ويكفي [نص المعاملة](../نص-المعاملة/). فمسرد خفيف يكفي.
- قاموسًا على مستوى المؤسسة يجبر كل قسم على معنى واحد لـ«العميل». اللغة المشتركة صالحة داخل [السياق المحدود](../السياق-المحدود/) واحد؛ وإجبارها على نطاق أوسع ينشئ نموذجًا منتفخًا متنازلًا.
- حين لا يوجد وصول إلى خبراء النطاق على الإطلاق. لا تزال تستطيع تسمية الأشياء جيدًا، لكنك لا تستطيع بناء لغة مشتركة وحدك؛ وكن صادقًا في أنك تخمّن.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| سوء فهم أقل بين العمل والمطورين | تتطلب وقتًا مستدامًا من خبراء النطاق، المشغولين كثيرًا |
| يستطيع الخبراء قراءة الاختبارات وحتى الكود والطعن فيها | قد يكون الاتفاق على مصطلحات دقيقة بطيئًا وحساسًا سياسيًا |
| تظهر فجوات النموذج جملًا محرجة، مبكرًا | لإعادة تسمية الكود حين تتغير اللغة كلفة إعادة هيكلة حقيقية |
| يتعلم أعضاء الفريق الجدد النطاق والكود معًا | قد تتصادم مصطلحات النطاق مع المصطلحات التقنية أو أسماء الأطر |
| تجعل حدود السياقات مرئية حيث تغيّر الكلمات معناها | المسرد الذي لا يصونه أحد ينجرف ويعطي ثقة زائفة |

التوتر المحوري بين الدقة والجهد. تتطلب لغة مشتركة حقًا محادثة، وإعادة تسمية، وإعادة هيكلة مستمرة، تنافس تسليم الميزات. والفرق التي تعامل المسرد مستندًا يُكتب مرة تحصل على الكلفة بلا الفائدة. ضع الجهد حيث النطاق معقد وقيّم، في [النطاق الأساسي](../النطاق-الأساسي/) لديك، واقبل لمسة أخف للمجالات الداعمة.

## ملاحظات التنفيذ

- **استمع للترجمة.** حين يقول أحدهم «ذلك أساسًا...» أو «في الكود نسميه...»، تكون قد وجدت فجوة.
- **دع الخبراء يفوزون بنزاعات التسمية في نموذج النطاق.** يملك المطورون الأسماء التقنية (المحوّلات، والمستودعات، والمتحكمات)؛ ويملك الخبراء أسماء النطاق.
- **فضّل الكلمات المحددة على العامة.** `Manager` و`Processor` و`Data` و`Info` و`Status` برموز رقمية علامات تحذير. انظر [الواجهة الكاشفة عن النية](../الواجهة-الكاشفة-عن-النية/).
- **اكتب اختبارات القبول باللغة.** تعمل سيناريوهات Given/When/Then بمصطلحات النطاق مسردًا حيًّا لا يستطيع الانجراف عن الكود.
- **احفظ مسردًا قصيرًا بجوار الكود.** ملف markdown في الوحدة، يُراجع في طلبات السحب، أفضل من صفحة ويكي لا يحدّثها أحد.
- **انتبه للترجمة عند الأطراف.** ستستخدم السياقات الأخرى والأنظمة الخارجية كلماتها الخاصة. ترجم عند الحد بـ[طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) بدلًا من ترك المصطلحات الأجنبية تتسرب.
- **انتبه للكلمات التي تنقسم.** إن كان «الحجز» يعني شيئًا عند مكتب الاستقبال وآخر في الفوترة، فذلك دليل على سياقين، ينبغي أن تسجّلهما [خريطة السياقات](../خريطة-السياقات/).
- **الإنجليزية مقابل اللغة المحلية.** تحفظ الفرق التي يتحدث خبراؤها لغة أخرى أحيانًا مصطلحات النطاق دون ترجمة في كود إنجليزي في ما عدا ذلك. وهذا مقبول إن أبقى اللغة صادقة.

## استخدامات معروفة

- تُظهر أمثلة Evans نفسه في *Domain-Driven Design*، ومنها نموذج شحن البضائع، اللغة تتطور مع تعلم الفريق.
- تستخدم أدوات التطوير الموجه بالسلوك (BDD) مثل Cucumber سيناريوهات Gherkin مكتوبة بلغة النطاق، طريقة شائعة لجعل اللغة قابلة للتنفيذ.
- تبدأ إرشادات Microsoft لتحليل النطاق للخدمات المصغرة من اللغة المشتركة لكل سياق محدود.
- تُستخدم ورش عصف الأحداث، التي أنشأها Alberto Brandolini، على نطاق واسع لاكتشاف لغة نطاق عبر أحداث النطاق.

## أنماط ذات صلة

- [السياق المحدود](../السياق-المحدود/): الحد الذي تصمد داخله لغة مشتركة واحدة؛ والمصطلح ذو المعنيين يقتضي سياقين.
- [خريطة السياقات](../خريطة-السياقات/): تُظهر كيف ترتبط لغات السياقات المختلفة وأين تحدث الترجمة.
- [نموذج النطاق](../نموذج-النطاق/): النموذج الكائني الذي يعبّر عن اللغة في الكود.
- [الواجهة الكاشفة عن النية](../الواجهة-الكاشفة-عن-النية/): تسمية العمليات بما تعنيه، انضباط اللغة على مستوى الكود.
- [عصف الأحداث](../عصف-الأحداث/): صيغة ورشة لاكتشاف اللغة بسرعة.
- [كائن القيمة](../كائن-القيمة/): يعطي أسماء لمفاهيم نطاق صغيرة كانت ستكون أنواعًا بدائية.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): تحمي اللغة من المفردات الأجنبية عند نقاط التكامل.
- [النطاق الأساسي](../النطاق-الأساسي/): حيث يؤتي الاستثمار في لغة غنية أكثر ثماره.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 2، «Communication and the Use of Language». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Martin Fowler، «UbiquitousLanguage»، martinfowler.com، 2006. <https://martinfowler.com/bliki/UbiquitousLanguage.html>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021.
- Alberto Brandolini، *Introducing EventStorming*، Leanpub.
- Microsoft، «Use domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- ويكيبيديا، «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
