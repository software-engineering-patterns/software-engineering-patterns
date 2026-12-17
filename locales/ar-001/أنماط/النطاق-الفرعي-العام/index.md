---
title: النطاق الفرعي العام
slug: النطاق-الفرعي-العام
category: domain-driven-design
kind: pattern
summary: حدد أجزاء عملك التي تحتاجها كل شركة في موقعك لكن لا يتنافس فيها أحد، واشترها، أو اعتمدها، أو ابنها بالحد الأدنى بدلًا من نمذجتها بعناية.
aliases:
  - النطاق الفرعي العام
  - النطاق العام
  - Generic Subdomain
  - Generic Domain
tags:
  - strategic-design
  - distillation
  - build-versus-buy
  - domain-modeling
related:
  - النطاق-الأساسي
  - النطاق-الفرعي-الداعم
  - السياق-المحدود
  - طبقة-مكافحة-الفساد
  - خريطة-السياقات
  - الممتثل
  - التقسيم-حسب-النطاق-الفرعي
  - المحوّل
---
# النطاق الفرعي العام

## ملخص

النطاق الفرعي العام جزء من مشكلة العمل حقيقي وضروري لكنه ليس خاصًا بك: المصادقة، والفوترة، وتسليم البريد، والمناطق الزمنية، وحساب الضرائب، ودفاتر المحاسبة. تحتاج كل شركة جادة واحدًا، ويوجد حل جيد أصلًا. ويقول النمط أن تتعرف على هذه المجالات صراحة، وتبقيها خارج نموذجك الأساسي، وتحصل عليها بأرخص ما يمكن، عادةً بشراء حل موجود أو اعتماده، حتى يقضي أفضل الناس لديك وقتهم على [النطاق الأساسي](../النطاق-الأساسي/).

## أسماء أخرى

النطاق العام (Generic Domain). يكتب Eric Evans «Generic Subdomains» بصيغة الجمع، اسمًا لنمط تقطير في *Domain-Driven Design*. ويختصره مؤلفون لاحقون أحيانًا إلى «النطاق العام» أو ببساطة قدرة «سلعية».

## الغرض

فصل الأجزاء المتماسكة الضرورية لكن غير المميِّزة من نظام عن الأساسي، حتى تتوقف عن استهلاك انتباه التصميم ويمكن تلبيتها بمنتجات جاهزة، أو مكتبات مفتوحة المصدر، أو نماذج منشورة، أو تنفيذ داخلي رقيق.

## المشكلة

تخيّل شركة ناشئة تجدول ممرضي الرعاية المنزلية. ميزتها التنافسية محرك مطابقة يقرن الممرضين بالمرضى حسب المهارة، واستمرارية الرعاية، ووقت السفر، وقواعد العمل. وهناك تكسب أو تخسر.

بعد ثمانية عشر شهرًا، تحكي قاعدة الكود قصة مختلفة. كتب الفريق تدفق تسجيل الدخول وإعادة تعيين كلمة المرور الخاص به، بمخطط مصادقة متعددة العوامل مصنوع محليًا. ولديه غلاف بوابة SMS مخصص بمنطق إعادة محاولة، ومولّد فواتير مصنوع يدويًا ينسّق ملفات PDF، وحاسبة ضريبة مبيعات داخلية يحدّثها أحدهم كلما اشتكى عميل. وبدأ كلٌّ منها «إنها بضع ساعات عمل فقط». ولكلٍّ منها الآن علل، ونداءات مناوبة، وقائمة أعمال. ويقضي أكثر المهندسين خبرة نصف أسبوعه على مولّد الفواتير لأنه كتبه ولا أحد آخر يفهم قواعد التقريب فيه.

في الأثناء يصون محرك المطابقة، سبب وجود الشركة، مطور مبتدئ بين مهام أخرى. لم يتخذ أحد قرارًا سيئًا في أي يوم منفرد. ببساطة لم يرسم الفريق قط خطًا بين ما يجعل العمل متميزًا وما يجب أن يفعله كل عمل.

## السياق والقوى المؤثرة

- **الانتباه أشح الموارد.** [نمذجة النطاق](https://en.wikipedia.org/wiki/Domain-driven_design) العميقة مكلفة. تستطيع تحملها في أماكن قليلة، لا في كل مكان.
- **لا تزال المشكلات السلعية صعبة.** المصادقة، والضرائب، والتقاويم مليئة بالحالات الحدية. و«عام» تعني «غير مميِّز»، لا «سهل».
- **توجد حلول جيدة.** استوعب الموردون والمشاريع مفتوحة المصدر أصلًا سنوات من الحالات الحدية التي ستعيد اكتشافها حادثة تلو الأخرى.
- **تجلب الحلول الخارجية نموذجها الخاص.** لمنتج فوترة فكرته الخاصة عن «العميل» و«الاشتراك». واعتماده يعني العيش مع ذلك النموذج أو ترجمته.
- **الاعتماد على المورّد كلفة.** صارت تغييرات التسعير، والانقطاعات، والإهمالات مشكلتك أيضًا.
- **يتغير التصنيف مع الوقت.** قد تصبح قدرة عامة اليوم استراتيجية غدًا، والعكس.

## الحل

حدد النطاقات الفرعية لعملك وصنّف كلًّا منها. النطاق الفرعي العام معقد بما يكفي ليهم، وضروري لتشغيل العمل، ومطابق في جوهره لما تحتاجه شركات أخرى. وبمجرد تسميته، عامله بشكل مختلف عن الأساسي:

1. **اختر أرخص طريقة كافية للحصول عليه.** يناقش Evans أربعة خيارات: حل جاهز، وتصميم أو نموذج منشور (معيار مثل رموز العملات ISO 4217 أو نمط محاسبي)، وتنفيذ مُسند لجهة خارجية، وتنفيذ داخلي. ولا تبنِ داخليًا إلا حين تخفق الخيارات الأخرى حقًا.
2. **ضعه في [السياق المحدود](../السياق-المحدود/) خاص به.** أبقِ مفاهيمه خارج نموذجك الأساسي. ينبغي أن يتحدث الأساسي عن «أبلغ ولي أمر المريض»، لا عن أطوال مقاطع SMS.
3. **كامل عن قصد.** قرر العلاقة في [خريطة السياقات](../خريطة-السياقات/) لديك. مع مورّد كبير، أنت في المصب عادةً. إما اعتمد نموذجه بصورة [الممتثل](../الممتثل/) أو احمِ أساسيك بـ[طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).
4. **وظّفه وفقًا لذلك.** لا تعيّن فيه أقوى منمذجي النطاق لديك. فالهندسة الكفؤة العملية تكفي.

المشاركون:

- **النطاق الأساسي**: القدرة المميِّزة التي تستهلك العامة.
- **النطاق الفرعي العام**: القدرة السلعية، كثيرًا ما يحققها منتج أو مكتبة.
- **المنفذ**: واجهة يملكها الأساسي، مصاغة بلغة الأساسي.
- **المحوّل أو طبقة مكافحة الفساد**: كود يعيّن المنفذ إلى نموذج الحل الخارجي.

## البنية

```mermaid
flowchart LR
    subgraph Core["Core domain: nurse matching"]
        M[Matching service]
        P[[PatientNotifier port]]
    end
    subgraph Generic["Generic subdomains"]
        A[Identity provider]
        S[Messaging vendor]
        T[Tax service]
    end
    M --> P
    P -. implemented by .-> AD[Notifier adapter]
    AD --> S
    M -->|token check| A
    M -->|invoice tax lines| T
```

تملك خدمة المطابقة منفذًا صغيرًا يتحدث لغة الأساسي. وينفذ محوّل المنفذ باستدعاء مورّد المراسلة وترجمة النتائج عائدة. ويُوصل إلى مزود الهوية وخدمة الضرائب عبر حدود رقيقة بالقدر نفسه. ولا شيء في الأساسي يستورد أنواع المورّد، فيمكن تبديل مورّد دون مس منطق المطابقة.

## مثال

تقرر شركة جدولة الممرضين أن إشعارات المرضى عامة. فتشتري خدمة مراسلة بدلًا من صيانة بوابتها الخاصة. ويعرّف الأساسي ما يحتاجه بمصطلحاته الخاصة.

```typescript
// Core domain: the port, in the language of care coordination.
export type NotificationOutcome =
  | { kind: "delivered"; reference: string }
  | { kind: "rejected"; reason: "invalid-recipient" | "opted-out" }
  | { kind: "deferred"; retryAfterMs: number };

export interface VisitReminder {
  visitId: string;
  recipientPhone: string; // E.164, for example +14155550123
  patientFirstName: string;
  nurseName: string;
  startsAt: Date;
  timeZone: string;       // IANA zone, for example America/Chicago
}

export interface PatientNotifier {
  remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome>;
}
```

المحوّل المكان الوحيد الذي يعرف عن المورّد. وتبقى أنواعه ورموز حالته هنا.

```typescript
// Generic subdomain boundary: translation to a vendor's model.
interface VendorSendResponse {
  sid: string;
  status: "queued" | "failed";
  errorCode?: number;
}

interface VendorMessagingClient {
  send(params: { to: string; from: string; body: string }): Promise<VendorSendResponse>;
}

class VendorRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("vendor rate limit");
  }
}

// Vendor-specific codes we care about; everything else is a hard failure.
const INVALID_NUMBER = 21211;
const RECIPIENT_UNSUBSCRIBED = 21610;

export class VendorPatientNotifier implements PatientNotifier {
  constructor(
    private readonly client: VendorMessagingClient,
    private readonly senderNumber: string,
  ) {}

  async remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome> {
    const when = new Intl.DateTimeFormat("en-US", {
      timeZone: reminder.timeZone,
      weekday: "long",
      hour: "numeric",
      minute: "2-digit",
    }).format(reminder.startsAt);

    const body =
      `Hi ${reminder.patientFirstName}, ${reminder.nurseName} will visit you ${when}. ` +
      "Reply C to confirm.";

    try {
      const response = await this.client.send({
        to: reminder.recipientPhone,
        from: this.senderNumber,
        body,
      });
      if (response.status === "queued") return { kind: "delivered", reference: response.sid };
      if (response.errorCode === INVALID_NUMBER) return { kind: "rejected", reason: "invalid-recipient" };
      if (response.errorCode === RECIPIENT_UNSUBSCRIBED) return { kind: "rejected", reason: "opted-out" };
      throw new Error(`Messaging vendor failed with code ${response.errorCode ?? "unknown"}`);
    } catch (error) {
      if (error instanceof VendorRateLimitError) {
        return { kind: "deferred", retryAfterMs: error.retryAfterSeconds * 1_000 };
      }
      throw error;
    }
  }
}
```

يستخدم الأساسي المنفذ ويبقى مركزًا على قراراته الخاصة، مثل ماذا يفعل حين يكون ولي أمر قد ألغى الاشتراك.

```typescript
interface ScheduledVisit {
  id: string;
  patient: { firstName: string; contactPhone: string; timeZone: string };
  nurse: { displayName: string };
  startsAt: Date;
}

interface CareTeamAlerts {
  flagUnreachablePatient(visitId: string, reason: string): Promise<void>;
}

export class VisitReminderService {
  constructor(
    private readonly notifier: PatientNotifier,
    private readonly alerts: CareTeamAlerts,
  ) {}

  async sendReminder(visit: ScheduledVisit): Promise<void> {
    const outcome = await this.notifier.remindOfVisit({
      visitId: visit.id,
      recipientPhone: visit.patient.contactPhone,
      patientFirstName: visit.patient.firstName,
      nurseName: visit.nurse.displayName,
      startsAt: visit.startsAt,
      timeZone: visit.patient.timeZone,
    });

    switch (outcome.kind) {
      case "delivered":
        return;
      case "rejected":
        // A care decision, not a messaging one: a human calls the patient.
        await this.alerts.flagUnreachablePatient(visit.id, outcome.reason);
        return;
      case "deferred":
        throw new Error(`Reminder for ${visit.id} deferred by ${outcome.retryAfterMs} ms`);
    }
  }
}
```

لاحظ ما لم يُبنَ: لا طابور رسائل لـSMS، ولا توجيه للمشغّلين، ولا قاعدة بيانات لإيصالات التسليم. فتلك مشكلات المورّد. وكتبت الشركة نحو 60 سطرًا من الترجمة، وتعيش القاعدة المثيرة (صعّد المرضى الذين لا يمكن الوصول إليهم إلى إنسان) في الأساسي حيث تنتمي.

## متى تستخدمه

- حين تكون القدرة ضرورية لكن العملاء لن يختاروك أبدًا بسببها: تسجيل الدخول، وإعادة تعيين كلمة المرور، والرواتب، والفوترة، والبريد، وتصيير PDF، والتحقق من العناوين.
- حين يحلها منتج، أو مكتبة، أو معيار منشور ناضج أصلًا جيدًا بما يكفي لحجمك.
- حين ينفق فريقك وقت تصميم كبار المطورين على قدرة لا علاقة لها بميزتك التنافسية.
- حين تقسم نظامًا وتحتاج أن تقرر أين تستثمر؛ فتصنيف النطاقات الفرعية الخطوة الأولى في [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/).
- حين تجعل اللوائح أو المعايير (قواعد الضرائب، والمحاسبة، والتشفير) الحل المصنوع محليًا خطرًا.

## متى لا تستخدمه

- حين تكون القدرة «العامة» في الواقع طريقة تنافسك. لشركة مدفوعات، معالجة الدفع هي الأساسي. ولشركة برمجيات ضرائب، حساب الضرائب هو الأساسي.
- حين لا يوجد حل كافٍ، أو يلوي كل حل متاح نموذجك الأساسي بشدة لدرجة أن الترجمة تكلف أكثر من البناء. فهو حينها على الأرجح [النطاق الفرعي الداعم](../النطاق-الفرعي-الداعم/)، وتبنيه ببساطة.
- حين تكون القدرة تافهة (تنسيق تاريخ، أو تحقق من خمسة أسطر). فجلب مورّد أو سياق منفصل لها يضيف عبئًا أكثر مما يزيل.
- حين تبني نموذجًا أوليًا لتتعلم هل يعمل العمل أصلًا. خذ الطريق الأسرع، وصنّف بمجرد أن تعرف ما الأساسي.
- حين تمنع قواعد إقامة البيانات، أو الأمن، أو العقود استخدام مزود خارجي ولا تستطيع تلبيتها بمصدر مفتوح مستضاف ذاتيًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحرر أفضل الناس لديك للنطاق الأساسي | تعتمد نموذج غيرك وغرائبه |
| يرث سنوات من الحالات الحدية والإصلاحات من مورّد أو مجتمع | يصبح الارتهان للمورّد، وتغييرات التسعير، والإهمالات خطرك |
| أسرع تسليمًا من البناء عادةً | لا يزال يجب كتابة كود التكامل والترجمة واختباره |
| يبقي الحد الواضح المفاهيم السلعية خارج النموذج الأساسي | التخصيص محدود، وقد يتسلل الضغط للتخصيص |
| كثيرًا ما يكون أكثر أمانًا وامتثالًا من نسخة مصنوعة محليًا | صار انقطاع لدى المزود انقطاعًا لديك |

التوتر المحوري بين التحكم والتركيز. يعطيك البناء تحكمًا كاملًا في قدرة لا تميّزك، بثمن انتباه كان يمكنك إنفاقه على ما يميّزك. ويعطيك الشراء التركيز بثمن التحكم. ويحسم النمط ذلك لصالح التركيز، ومنفذ الهروب هو الحد: لأن الأساسي يتحدث إلى منفذ بلغته الخاصة، تستطيع تغيير المزود، أو حتى جلب القدرة إلى الداخل، دون إعادة كتابة الأساسي. أبقِ ذلك الحد صادقًا ويبقى خطر الارتهان قابلًا للإدارة.

## ملاحظات التنفيذ

- **صنّف مع العمل، لا وحدك.** اسأل «هل سيختارنا عميل على منافس بسبب هذا؟» يجيب أهل المنتج والعمل عن ذلك أفضل من المهندسين. ومخططات النطاق الأساسي، التي ترسم تمايز العمل مقابل تعقيد النموذج، أداة ورشة مفيدة.
- **العام ليس كغير المهم.** يوقف انقطاع مزود الهوية عملك كله. اختر الحلول العامة بالعناية نفسها التي تعطيها لأي اعتماد حرج، وغلّف الاستدعاءات البعيدة بـ[المهلة](../المهلة/) و[إعادة المحاولة](../إعادة-المحاولة/) حيث يناسب.
- **قاوم تسلل التخصيص.** تنخفض قيمة الحل الجاهز مع كل تفرع وإضافة تضيفها. وإن ظللت تخصص، فقد تكون تنظر إلى نطاق فرعي داعم أو حتى أساسي متنكر.
- **ترجم عند الطرف.** أبقِ معرّفات المورّد، ورموز أخطائه، وتعداداته داخل المحوّل. ويكفي [المحوّل](../المحوّل/) لسطح صغير؛ وتؤتي طبقة مكافحة فساد كاملة ثمارها حين يكون نموذج المورّد كبيرًا أو مربكًا.
- **اختبر المنفذ، لا المورّد.** اكتب اختبارات عقود للمحوّل مقابل بيئة المورّد التجريبية، واستخدم تنفيذًا بديلًا للمنفذ في اختبارات الأساسي.
- **راجع التصنيف.** راجعه حين تتغير الاستراتيجية. قد يصبح نطاق فرعي عام أساسيًا (بائع تجزئة يحوّل لوجستياته إلى منتج)، وقد يصبح أساسي سابق عامًا بمجرد أن يحوّله السوق إلى سلعة.

## استخدامات معروفة

- الهوية: تتيح منتجات مثل Keycloak وAuth0 وOkta وMicrosoft Entra ID للفرق معاملة المصادقة وتسجيل الدخول الموحد عامةً.
- المدفوعات: تتيح معالجات مثل Stripe وAdyen وأمثالها لمعظم التجار معاملة معالجة البطاقات عامةً.
- المراسلة: تغطي خدمات البريد والرسائل النصية المعاملاتية (مثل Amazon SES وSendGrid وTwilio) التسليم، ومعالجة الارتدادات، وقواعد المشغّلين.
- المحاسبة وتخطيط موارد المؤسسات: تعتمد شركات كثيرة أنظمة محاسبة [تجارية جاهزة](https://en.wikipedia.org/wiki/Commercial_off-the-shelf) مغلفة بدلًا من نمذجة الدفاتر بنفسها.
- المناطق الزمنية والتقاويم: قاعدة بيانات المناطق الزمنية IANA نموذج منشور يعتمده كل نظام تقريبًا بدلًا من إعادة اختراعه.

## أنماط ذات صلة

- [النطاق الأساسي](../النطاق-الأساسي/): الجزء المميِّز الذي تُفصل عنه النطاقات الفرعية العامة لحمايته.
- [النطاق الفرعي الداعم](../النطاق-الفرعي-الداعم/): خاص بعملك لكنه غير مميِّز؛ تبنيه، ببساطة، لأن أحدًا لا يبيعه.
- [السياق المحدود](../السياق-المحدود/): الحد الذي يمنع نموذج النطاق الفرعي العام من التسرب إلى الأساسي.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): طبقة الترجمة التي تحمي الأساسي من نموذج المورّد.
- [الممتثل](../الممتثل/): البديل الأرخص حين يكون نموذج المورّد مقبولًا كما هو.
- [خريطة السياقات](../خريطة-السياقات/): حيث تسجّل العلاقة بين الأساسي وكل نطاق فرعي عام.
- [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/): يستخدم تصنيف النطاقات الفرعية لتشكيل الخدمات.
- [المحوّل](../المحوّل/): الآلية على مستوى الكائن التي تنفذ منفذًا أساسيًا فوق واجهة مورّد برمجية.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 15، «Distillation». مصدر النمط. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 2، «Domains, Subdomains, and Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021، الفصل 1، «Analyzing Business Domains». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft، «Using domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew، «Core Domain Charts»، GitHub. <https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler، «DomainDrivenDesign»، martinfowler.com، 2020. <https://martinfowler.com/bliki/DomainDrivenDesign.html>
- ويكيبيديا، «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
