---
title: معمارية البصلة
slug: معمارية-البصلة
category: architecture
kind: pattern
summary: رتّب التطبيق في حلقات متحدة المركز بنموذج النطاق في المركز، حيث لا تعتمد كل حلقة إلا على الحلقات الأقرب إلى المركز وتعيش البنية التحتية في الخارج.
aliases:
  - معمارية البصلة
  - Onion Architecture
tags:
  - architecture-style
  - domain-driven-design
  - dependency-inversion
  - testability
related:
  - المعمارية-السداسية
  - المعمارية-النظيفة
  - المعمارية-الطبقية
  - نموذج-النطاق
  - المستودع
  - خدمة-التطبيق
  - خدمة-النطاق
  - مبدأ-عكس-التبعية
---
# معمارية البصلة

## ملخص

تضع معمارية البصلة، التي وصفها جيفري باليرمو عام 2008، نموذج النطاق في مركز التطبيق وتغلّفه بحلقات: خدمات النطاق، ثم خدمات التطبيق، ثم الحلقة الخارجية من واجهة المستخدم، والبنية التحتية، والاختبارات. والقاعدة أن الشيفرة لا تعتمد إلا على الحلقات الأقرب إلى المركز. وتُعلن واجهات الوصول إلى البيانات والبنية التحتية الأخرى في الحلقات الداخلية وتُطبَّق في الخارجية، فتكون قاعدة البيانات تفصيلًا عند الحافة لا الأساس الذي يجلس عليه كل شيء.

## الغرض

ضبط الاقتران في تطبيقات الأعمال طويلة العمر بجعل نموذج النطاق مستقلًا عن البنية التحتية، حتى يمكن اختبار قواعد العمل وتغييرها دون لمس الوصول إلى البيانات، أو واجهة المستخدم، أو شيفرة الأطراف الثالثة، وحتى يمكن استبدال البنية التحتية دون لمس قواعد العمل.

## المشكلة

تصوّر نظام جدولة عيادة مبنيًا بالطبقات الثلاث الكلاسيكية: واجهة المستخدم في الأعلى، ومنطق العمل في المنتصف، والوصول إلى البيانات في الأسفل. تشير طبقة العمل مباشرة إلى طبقة الوصول إلى البيانات، لأنها تحتاج إلى تحميل المواعيد وحفظها. ومع الوقت، صار صنف `Appointment` في طبقة العمل الكيان المولّد بواسطة ORM، بمجموعات محمّلة كسولًا وتعليقات توضيحية لقاعدة البيانات. وقاعدة «لا يمكن أن يكون للممارس مواعيد متداخلة» تُفرض جزئيًا في إجراء مخزّن وجزئيًا في طريقة خدمة، وطريقة الخدمة تفتح معاملة قاعدة بيانات لفعل ذلك.

الآن تريد العيادة حجزًا عبر الإنترنت من خلال واجهة برمجية لشريك، وانتقالًا إلى قاعدة بيانات مختلفة، ومجموعة اختبارات موثوقة لقواعد الجدولة. ولا شيء من ذلك سهل. فمنطق العمل لا يمكن ترجمته دون مشروع الوصول إلى البيانات. والاختبارات تحتاج إلى قاعدة بيانات. والانتقال إلى قاعدة البيانات الجديدة يعني إعادة كتابة طبقة العمل، لأنها مشكّلة حول ORM القديم.

كان تشخيص باليرمو أن الطبقات التقليدية تخطئ اتجاه تبعية واحدة. فينبغي ألا تعتمد طبقة العمل على الوصول إلى البيانات؛ بل ينبغي أن يعتمد الوصول إلى البيانات على طبقة العمل.

## السياق والقوى المؤثرة

- **النطاق هو الأصل طويل العمر.** تتبدل أطر العمل، وقواعد البيانات، وتقنيات واجهة المستخدم كل بضع سنوات؛ وتبقى قواعد الجدولة.
- **تحتاج قواعد العمل إلى اختبارات سريعة معزولة.** تشغيل قاعدة بيانات لكل فحص قاعدة بطيء وهش.
- **ما زال يجب الوصول إلى البنية التحتية.** يجب أن يحمّل التطبيق البيانات ويحفظها، ويرسل الرسائل، ويستدعي الخدمات الخارجية.
- **تحتاج الفرق إلى قاعدة بسيطة قابلة للفحص.** يمكن فرض «لا تعتمد إلا إلى الداخل» بمراجع المشاريع أو قواعد الفحص.
- **بنية أكثر، شيفرة أكثر.** الواجهات، والتخطيطات، وإعداد حقن التبعيات تكلّف جهدًا قد لا يعوّضه تطبيق بسيط.

## الحل

رتّب الشيفرة في حلقات متحدة المركز وافرض قاعدة واحدة: **كل اقتران نحو المركز**.

حلقات باليرمو الأصلية، من الداخل إلى الخارج:

- **نموذج النطاق**: الكيانات وكائنات القيمة التي تمثّل حالة العمل وسلوكه. لا يعتمد على أي شيء آخر في التطبيق. انظر [نموذج النطاق](../نموذج-النطاق/).
- **خدمات النطاق**: منطق النطاق الذي لا ينتمي إلى كيان واحد، مع الواجهات التي يحتاجها النطاق من الخارج، مثل واجهات [المستودع](../المستودع/). انظر [خدمة النطاق](../خدمة-النطاق/).
- **خدمات التطبيق**: حالات الاستخدام التي تنسّق النطاق: تحمّل التجميعات عبر واجهات المستودعات، وتستدعي منطق النطاق، وتحفظ النتائج. انظر [خدمة التطبيق](../خدمة-التطبيق/).
- **الحلقة الخارجية: واجهة المستخدم، والبنية التحتية، والاختبارات**: كل ما يلمس العالم الخارجي. تعيش هنا تطبيقات المستودعات، ومتحكمات الويب، ومعالجات الرسائل، ومحوّلات الملفات والبريد، ومجموعة الاختبارات، جنبًا إلى جنب.

في الجزء الثالث من سلسلته، سرد باليرمو أربعة مبادئ أساسية: يُبنى التطبيق حول نموذج كائنات مستقل؛ وتعرّف الطبقات الداخلية الواجهات وتطبّقها الطبقات الخارجية؛ واتجاه الاقتران نحو المركز؛ ويمكن ترجمة كل شيفرة نواة التطبيق وتشغيلها منفصلة عن البنية التحتية.

الآلية هي [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): تعرّف حلقة داخلية التجريد الذي تحتاجه، وتوفّر الحلقة الخارجية التطبيق، ويصلهما جذر تركيب عند البدء عبر [حقن التبعيات](https://en.wikipedia.org/wiki/Dependency_injection).

فرق واحد عن الطبقات التقليدية يسهل تفويته: يمكن لحلقة خارجية استدعاء أي حلقة داخلها، لا التالية فقط. فيمكن لمتحكم استخدام كائن قيمة من النطاق مباشرة؛ وما لا يستطيعه أبدًا هو جعل النطاق يعتمد على المتحكم.

## البنية

```mermaid
flowchart TB
    subgraph Outer["Outer ring: UI, infrastructure, tests"]
        UI[HTTP controllers]
        Infra[SQL repositories, email sender]
        Tests[Test suite]
        subgraph AppSvc["Application services"]
            Book[BookAppointment]
            subgraph DomSvc["Domain services"]
                Policy[SchedulingPolicy]
                RepoI[[AppointmentRepository interface]]
                subgraph Core["Domain model"]
                    Appt[Appointment, TimeSlot]
                end
            end
        end
    end
    UI --> Book
    Tests --> Book
    Book --> Policy
    Book --> RepoI
    Policy --> Appt
    Infra -. implements .-> RepoI
```

لا يمكن لكل صندوق متداخل أن يشير إلا إلى الصناديق داخله. يطبّق مستودع SQL في الحلقة الخارجية واجهة من حلقة خدمات النطاق؛ ولا شيء في الداخل يعرف بوجود مستودع SQL. وتجلس الاختبارات في الحلقة الخارجية مع واجهة المستخدم لأنها، مثل واجهة المستخدم، تقود التطبيق من الخارج.

## مثال

نموذج النطاق TypeScript عادية دون استيرادات من خارجه.

```typescript
// domain/model.ts
export class TimeSlot {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new Error("A time slot must end after it starts");
  }
  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
  get minutes(): number {
    return (this.end.getTime() - this.start.getTime()) / 60_000;
  }
}

export class Appointment {
  private constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly slot: TimeSlot,
    private _status: "booked" | "canceled",
  ) {}

  static book(id: string, practitionerId: string, patientId: string, slot: TimeSlot): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, "booked");
  }

  static restore(id: string, practitionerId: string, patientId: string, slot: TimeSlot, status: "booked" | "canceled"): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, status);
  }

  get status() { return this._status; }

  cancel(now: Date): void {
    if (this.slot.start.getTime() - now.getTime() < 24 * 3_600_000) throw new Error("Cancellations need 24 hours' notice");
    this._status = "canceled";
  }
}
```

تحمل حلقة خدمات النطاق سياسة الجدولة والواجهات التي يحتاجها النطاق:

```typescript
// domain/services.ts
import { type Appointment, TimeSlot } from "./model.js";

export interface AppointmentRepository {
  findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]>;
  add(appointment: Appointment): Promise<void>;
}

export class SchedulingPolicy {
  constructor(private readonly openingHour = 8, private readonly closingHour = 18) {}

  check(slot: TimeSlot, existing: readonly Appointment[]): void {
    if (slot.minutes < 15 || slot.minutes > 120) throw new Error("Appointments last 15 to 120 minutes");
    if (slot.start.getUTCHours() < this.openingHour || slot.end.getUTCHours() > this.closingHour) throw new Error("Outside clinic hours");
    const clash = existing.find((a) => a.status === "booked" && a.slot.overlaps(slot));
    if (clash) throw new Error(`Practitioner already booked (appointment ${clash.id})`);
  }
}
```

تنسّق حلقة خدمات التطبيق حالة استخدام. وتعرّف حاجاتها الموجهة للخارج (الإشعارات، وتوليد المعرّفات) واجهات أيضًا:

```typescript
// application/book-appointment.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import { type AppointmentRepository, SchedulingPolicy } from "../domain/services.js";

export interface Notifier { appointmentBooked(appointment: Appointment): Promise<void> }

export class BookAppointment {
  constructor(
    private readonly appointments: AppointmentRepository,
    private readonly policy: SchedulingPolicy,
    private readonly notifier: Notifier,
    private readonly newId: () => string,
  ) {}

  async execute(input: { practitionerId: string; patientId: string; start: string; durationMinutes: number }): Promise<string> {
    const start = new Date(input.start);
    const slot = new TimeSlot(start, new Date(start.getTime() + input.durationMinutes * 60_000));
    const existing = await this.appointments.findForPractitioner(input.practitionerId, start);
    this.policy.check(slot, existing);
    const appointment = Appointment.book(this.newId(), input.practitionerId, input.patientId, slot);
    await this.appointments.add(appointment);
    await this.notifier.appointmentBooked(appointment);
    return appointment.id;
  }
}
```

تطبّق الحلقة الخارجية الواجهات وتوصل كل شيء معًا:

```typescript
// infrastructure/sql-appointment-repository.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import type { AppointmentRepository } from "../domain/services.js";

interface Row { id: string; practitioner_id: string; patient_id: string; starts_at: Date; ends_at: Date; status: "booked" | "canceled" }
export interface Db { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: Db) {}

  async findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]> {
    const rows = await this.db.query<Row>(
      "SELECT * FROM appointments WHERE practitioner_id = $1 AND starts_at::date = $2::date",
      [practitionerId, day.toISOString()],
    );
    return rows.map((r) => Appointment.restore(r.id, r.practitioner_id, r.patient_id, new TimeSlot(r.starts_at, r.ends_at), r.status));
  }

  async add(a: Appointment): Promise<void> {
    await this.db.query(
      "INSERT INTO appointments (id, practitioner_id, patient_id, starts_at, ends_at, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [a.id, a.practitionerId, a.patientId, a.slot.start, a.slot.end, a.status],
    );
  }
}

// main.ts (composition root, also in the outer ring)
declare const db: Db;
const bookAppointment = new BookAppointment(
  new SqlAppointmentRepository(db),
  new SchedulingPolicy(8, 18),
  { appointmentBooked: async (a) => console.log(`email patient ${a.patientId} about ${a.id}`) },
  () => crypto.randomUUID(),
);

const id = await bookAppointment.execute({ practitionerId: "dr-okafor", patientId: "p-311", start: "2027-03-02T09:30:00Z", durationMinutes: 30 });
```

(يستورد جذر التركيب `BookAppointment` من حلقة التطبيق؛ وقد حُذفت الاستيرادات لإبقاء المقتطف قصيرًا.) لا يحتاج اختبار وحدة لـ`SchedulingPolicy` أي إعداد إطلاقًا، ولا يحتاج اختبار `BookAppointment` إلا `AppointmentRepository` في الذاكرة من اثني عشر سطرًا.

## متى تستخدمه

- في تطبيق أعمال طويل العمر بقواعد نطاق حقيقية، حيث سيعيش النطاق أطول من إطار العمل وقاعدة البيانات الحاليين.
- مع الفرق التي تمارس التصميم الموجه بالنطاق وتريد أن يبقى نموذج النطاق خاليًا من شواغل الاستمرارية.
- في المشاريع التي تستطيع فيها فرض حدود الحلقات آليًا، مثلًا بحزم أو مشاريع منفصلة وقواعد فحص على الاستيرادات.
- في الأنظمة التي يُرجَّح فيها استبدال قاعدة البيانات أو المزوّدين الخارجيين، أو التي تحتاج اختباراتها إلى العمل دونهم.

## متى لا تستخدمه

- في تطبيقات CRUD المتمحورة حول البيانات قليلة السلوك. فالحلقات ستغلّف دوال الجلب والتعيين، والتخطيط بين الحلقات سيكون أغلب الشيفرة.
- في الأدوات والنماذج الأولية قصيرة العمر.
- حين يعامل الفريق الحلقات مجلدات دون فرض قاعدة التبعية. فذلك ينتج كلفة البنية دون أي من حمايتها.
- حين لا تحتاج إلا إلى تقسيم الداخل والخارج. فـ[المعمارية السداسية](../المعمارية-السداسية/) تمنحك ذلك بطبقات مفروضة أقل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُترجم النطاق ويعمل دون بنية تحتية | مشاريع، وواجهات، وشيفرة تخطيط أكثر |
| البنية التحتية قابلة للاستبدال خلف واجهات الحلقات الداخلية | التخطيط بين صفوف الاستمرارية وكائنات النطاق متكرر |
| قاعدة تبعية واضحة قابلة للفرض | الخط بين خدمات النطاق وخدمات التطبيق كثيرًا ما يُتجادل فيه |
| اختبارات القواعد سريعة ولا تحتاج إلى قاعدة بيانات | قد تصبح واجهات المستودعات عامة ومسرّبة إن صُممت بإهمال |
| تُبقي ORM خارج نموذج النطاق | مبالغة لـCRUD البسيط |

التوتر المحوري بين النقاء والبراغماتية. فإبقاء نموذج النطاق خاليًا من البنية التحتية يشتري طول العمر وقابلية الاختبار، ويكلّف شيفرة تخطيط وعدم مباشرة كل يوم. أنفق تلك الكلفة حيث يكون النطاق غنيًا؛ ودع الأجزاء البسيطة من النظام بسيطة، حتى داخل قاعدة شيفرة على شكل بصلة.

## ملاحظات التنفيذ

- **افرض القاعدة آليًا.** ضع كل حلقة في حزمتها أو مشروعها، أو أضف قاعدة فحص لحدود الاستيراد. فمراجعة الشيفرة وحدها لن تصمد.
- **واجهات المستودعات تنتمي إلى النطاق.** شكّلها حول التجميعات وأسئلة النطاق (`findForPractitioner`)، لا حول الجداول.
- **أبقِ أنواع ORM في الحلقة الخارجية.** خطّط الصفوف إلى كائنات نطاق في تطبيق المستودع، باستخدام مصنع على طريقة الاستعادة كما في المثال.
- **الاختبارات في الحلقة الخارجية** لكن ينبغي أن تمارس في الغالب الحلقات الداخلية عبر واجهاتها العامة.
- **ميّز بين أبناء العمومة الثلاثة.** تفرض البصلة الحلقات الداخلية (نموذج النطاق، وخدمات النطاق، وخدمات التطبيق). وتفرض [المعمارية السداسية](../المعمارية-السداسية/) داخلًا وخارجًا فقط، بمنافذ. وتسمّي [المعمارية النظيفة](../المعمارية-النظيفة/) الكيانات، وحالات الاستخدام، ومحوّلات الواجهات، وأطر العمل، وتضيف حدود مدخلات ومخرجات صريحة. والثلاث تتشارك قاعدة التبعية نحو الداخل.

## استخدامات معروفة

- قدّم جيفري باليرمو المصطلح في سلسلة مدونة من ثلاثة أجزاء عام 2008 وأتبعها بجزء رابع، مراجعة استعادية، عام 2013.
- يقدّم إرشاد معمارية .NET من Microsoft البصلة بجانب السداسية والمعمارية النظيفة عائلةً واحدة، مع تطبيق eShopOnWeb المرجعي مثالًا.
- تنظّم قوالب مشاريع كثيرة للتصميم الموجه بالنطاق في .NET وJava الحلول في مشاريع Domain وApplication وInfrastructure وفق هذا التخطيط.

## أنماط ذات صلة

- [المعمارية السداسية](../المعمارية-السداسية/): تقسيم الداخل والخارج بالمنافذ والمحوّلات؛ وتضيف البصلة حلقات مسمّاة في الداخل.
- [المعمارية النظيفة](../المعمارية-النظيفة/): توليف لاحق يعمّم حلقات البصلة وقاعدة تبعيتها.
- [المعمارية الطبقية](../المعمارية-الطبقية/): الأسلوب التقليدي الذي تعكس البصلة تبعية الوصول إلى البيانات فيه.
- [نموذج النطاق](../نموذج-النطاق/): مركز البصلة.
- [المستودع](../المستودع/): الواجهة التي يعلنها النطاق وتطبّقها البنية التحتية.
- [خدمة التطبيق](../خدمة-التطبيق/): الحلقة التي تنسّق حالات الاستخدام.
- [خدمة النطاق](../خدمة-النطاق/): تحمل منطق النطاق الذي يمتد عبر الكيانات.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): المبدأ الذي يجعل الاقتران نحو الداخل ممكنًا.

## المراجع وقراءات إضافية

- Jeffrey Palermo، «The Onion Architecture: part 1»، jeffreypalermo.com، 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Jeffrey Palermo، «The Onion Architecture: part 2»، jeffreypalermo.com، 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-2/>
- Jeffrey Palermo، «The Onion Architecture: part 3»، jeffreypalermo.com، 2008. <https://jeffreypalermo.com/2008/08/the-onion-architecture-part-3/>
- Jeffrey Palermo، «Onion Architecture: Part 4 – After Four Years»، jeffreypalermo.com، 2013. <https://jeffreypalermo.com/2013/08/onion-architecture-part-4-after-four-years/>
- Microsoft، «Common web application architectures»، أدلة معمارية .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003.
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- ويكيبيديا، «Hexagonal architecture (software)». يتناول البصلة والمعمارية النظيفة بوصفهما متغيرين. <https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
