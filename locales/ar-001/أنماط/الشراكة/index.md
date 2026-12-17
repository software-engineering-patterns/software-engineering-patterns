---
title: الشراكة
slug: الشراكة
category: domain-driven-design
kind: pattern
summary: حين ينجح السياقان المحدودان لفريقين أو يخفقان معًا، اجعلهما يخططان، ويتكاملان، ويُصدران معًا شريكين بدلًا من أن يملي أحدهما على الآخر.
aliases:
  - الشراكة
  - Partnership
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - team-organization
related:
  - النواة-المشتركة
  - العميل-والمورّد
  - خريطة-السياقات
  - السياق-المحدود
  - الطرق-المنفصلة
  - التكامل-المستمر
  - قانون-كونواي
  - مفتاح-الميزة
---
# الشراكة

## ملخص

الشراكة علاقة بين فريقين يعتمد [السياق المحدود](../السياق-المحدود/) الخاصان بهما على بعضهما بشدة لدرجة أن أحدهما لا يستطيع النجاح بينما يخفق الآخر. وبدلًا من أن يملي منبع الشروط على مصب، ينسق الفريقان تخطيطهما، ويديران التكامل معًا، ويجدولان إصداراتهما معًا. وأضافها Evans إلى مفردات رسم خرائط السياقات في *Domain-Driven Design Reference* لعام 2015.

## الغرض

جعل الاعتماد المتبادل بين فريقين صريحًا وقابلًا للإدارة بتأسيس تخطيط مشترك، وتكامل مملوك بالاشتراك، وتسليم منسق، حتى لا تكسر تغييرات أي فريق الآخر ويصل كلاهما إلى هدفهما المشترك.

## المشكلة

تطلق شركة توصيل طعام التوصيلات المجدولة: يطلب العملاء اليوم للتوصيل في السابعة مساء الغد. يملك فريق الطلبات دورة حياة الطلب وتجربة العميل. ويملك فريق الإرسال تعيين المندوبين والتوجيه. ولا يستطيع أيٌّ منهما شحن الميزة وحده. تحتاج الطلبات أن يقبل الإرسال خانة زمنية مستقبلية ويؤكد السعة. ويحتاج الإرسال أن ترسل الطلبات الطلبات المجدولة بنافذة توصيل وأن تعالج الإلغاءات قبل بدء الخانة.

في البداية، يعامل الفريقان هذا كأي تكامل بين منبع ومصب. تطلب الطلبات من الإرسال واجهة برمجية؛ فيضعها الإرسال في قائمة أعماله للربع القادم. وتبني الطلبات مقابل واجهة مخمَّنة. ويشحن الإرسال شيئًا مختلفًا. وتُظهر مراجعة كل دورة لكل فريق اللون الأخضر، ولا يعمل التدفق من الطرف إلى الطرف. ويتأخر موعد الإطلاق التسويقي مرتين. ويلوم كل فريق الآخر، لأن كلًّا منهما يرى الآخر الاعتماد.

المشكلة الحقيقية بنيوية. لهذين السياقين اعتماد متبادل على نتيجة مشتركة. ولا أحد منهما منبع. ولا تستطيع علاقة مصممة للاعتماد أحادي الاتجاه إدارة ذلك.

## السياق والقوى المؤثرة

- **الاعتماد المتبادل.** يحتاج كل فريق أشياء من الآخر. ولا يمكن معاملة أيٍّ منهما موردًا ثابتًا.
- **الهدف المشترك.** لا توجد نتيجة العمل (ميزة التوصيل المجدول) إلا حين يعمل الجانبان معًا.
- **لا تزال النماذج المنفصلة مهمة.** للطلبات والإرسال نموذجان مختلفان مشروعان لـ«الطلب»؛ ودمجهما في سياق واحد سيفقد ذلك الوضوح.
- **التنسيق يكلف وقتًا.** التخطيط المشترك، والمراسم المشتركة، والإصدارات المتزامنة تبطئ التدفق المستقل لكل فريق.
- **تتفاوت الثقة والقرب.** تعمل الشراكة حين تستطيع الفرق التحدث بسهولة وتريد التعاون. وتخفق عبر المسافة التنظيمية، أو السياسية، أو الجغرافية.
- **تتغير العلاقات.** قد تكون الشراكة الملائمة لإطلاق غير ضرورية بمجرد استقرار الميزة.

## الحل

حين يعني إخفاق في أيٍّ من سياقين إخفاق الهدف المشترك للاثنين، اجعل الفريقين اللذين يملكانهما شريكين. عمليًا:

- **التخطيط المشترك.** يخطط الفريقان معًا للميزات التي تعبر حدهما ويحاذيان معالمهما.
- **الإدارة المشتركة للتكامل.** تنتمي الواجهة بين السياقين إلى الفريقين. ويجوز لأيٍّ منهما اقتراح تغييرات؛ ولا يغيّرها أيٌّ منهما منفردًا.
- **اختبارات تكامل مشتركة.** تعمل مجموعة اختبارات تمارس التفاعل من الطرف إلى الطرف في خطي أنابيب الفريقين، فيخفق أي تغيير يكسر الشريك قبل الدمج.
- **إصدارات منسقة.** تُشحن التغييرات التي تؤثر في الواجهة معًا، كثيرًا خلف [مفتاح الميزة](../مفتاح-الميزة/) يتحكم فيه الفريقان.
- **تواصل مباشر.** يتحدث المطورون إلى بعضهم، لا عبر طابور تذاكر.

المشاركون:

- **سياقان محدودان**، لكلٍّ منهما نموذجه وكوده.
- **فريقان**، يملك كلٌّ منهما سياقًا واحدًا، باتفاق قائم على التعاون.
- **عقد التكامل**، مملوك ومطوَّر بالاشتراك.
- **مجموعة اختبارات وخطة إصدار مشتركتان**، الآلية العملية التي تبقي الشراكة صادقة.

يسهل خلط الشراكة بجارين على [خريطة السياقات](../خريطة-السياقات/). تعني [النواة المشتركة](../النواة-المشتركة/) أن الفريقين يتشاركان كودًا أو مخططًا فعليًا، مجموعة فرعية من النموذج يستخدمانها كلاهما. ولا تتشارك الشراكة أي نموذج؛ بل تتشارك المسؤولية والجدول. وعلاقة [العميل والمورّد](../العميل-والمورّد/) أحادية الاتجاه: تشكّل احتياجات عميل المصب خطط مورّد المنبع، لكن المورّد لا يعتمد على العميل. والشراكة ثنائية الاتجاه.

## البنية

```mermaid
flowchart LR
    subgraph Ordering["Ordering team / context"]
        OModel["Order, DeliveryWindow"]
    end
    subgraph Dispatch["Dispatch team / context"]
        DModel["Job, Slot, Courier"]
    end
    OModel -- "reserve slot, cancel" --> DModel
    DModel -- "slot confirmed, slot lost" --> OModel
    Contract[["Jointly owned contract<br/>+ shared integration tests<br/>+ release toggle"]]
    Ordering -.- Contract
    Dispatch -.- Contract
```

يرسل السياقان إلى بعضهما ويستقبلان من بعضهما، وهذا ما يجعل الاعتماد متبادلًا. وصندوق العقد ليس مكوّنًا مشتركًا وقت التشغيل. بل يمثل اتفاقًا: تعريفات الرسائل والواجهات البرمجية، ومجموعة اختبارات يشغّلها خطا الأنابيب كلاهما، ومفتاح إصدار يقلبه الفريقان معًا.

## مثال

يعرض فريق الإرسال واجهة برمجية لحجز الخانات، ويستهلكها فريق الطلبات. ويعتمد فريق الإرسال بدوره على الطلبات لأحداث الإلغاء. والجزء المثير ليس الواجهة البرمجية بل اختبار التكامل المصان بالاشتراك الذي يشغّله المستودعان كلاهما، ومفتاح الإصدار الذي يحرس الميزة.

```typescript
// Dispatch context: its own model of slots and capacity.
export interface SlotReservation {
  reservationId: string;
  orderRef: string;
  windowStart: Date;
  windowEnd: Date;
  status: "held" | "confirmed" | "released";
}

export class NoCapacityError extends Error {}

export class SlotService {
  private readonly reservations = new Map<string, SlotReservation>();
  constructor(private readonly capacityPerWindow: number) {}

  reserve(orderRef: string, windowStart: Date, windowEnd: Date): SlotReservation {
    const taken = [...this.reservations.values()].filter(
      (r) => r.status !== "released" && r.windowStart.getTime() === windowStart.getTime(),
    ).length;
    if (taken >= this.capacityPerWindow) throw new NoCapacityError(`No couriers free at ${windowStart.toISOString()}`);
    const reservation: SlotReservation = {
      reservationId: crypto.randomUUID(), orderRef, windowStart, windowEnd, status: "held",
    };
    this.reservations.set(reservation.reservationId, reservation);
    return reservation;
  }

  confirm(reservationId: string): void {
    this.mustFind(reservationId).status = "confirmed";
  }

  // Called when ordering publishes an OrderCanceled event: dispatch depends on ordering here.
  releaseForOrder(orderRef: string): void {
    for (const r of this.reservations.values()) if (r.orderRef === orderRef) r.status = "released";
  }

  private mustFind(id: string): SlotReservation {
    const r = this.reservations.get(id);
    if (!r) throw new Error(`Unknown reservation ${id}`);
    return r;
  }
}
```

```typescript
// Ordering context: its own model of scheduled orders.
export interface DispatchPort {
  reserve(orderRef: string, windowStart: Date, windowEnd: Date): { reservationId: string };
  confirm(reservationId: string): void;
  releaseForOrder(orderRef: string): void;
}

export interface Flags { isEnabled(flag: "scheduled-delivery"): boolean }

export type ScheduledOrder = {
  orderId: string;
  window: { start: Date; end: Date };
  reservationId: string;
  state: "placed" | "canceled";
};

export class SchedulingService {
  constructor(private readonly dispatch: DispatchPort, private readonly flags: Flags) {}

  place(orderId: string, start: Date): ScheduledOrder {
    if (!this.flags.isEnabled("scheduled-delivery")) throw new Error("Scheduled delivery is not available yet");
    const end = new Date(start.getTime() + 30 * 60_000);
    const { reservationId } = this.dispatch.reserve(orderId, start, end);
    this.dispatch.confirm(reservationId);
    return { orderId, window: { start, end }, reservationId, state: "placed" };
  }

  cancel(order: ScheduledOrder): ScheduledOrder {
    this.dispatch.releaseForOrder(order.orderId); // in production, an OrderCanceled event
    return { ...order, state: "canceled" };
  }
}
```

تعيش الشراكة في ملف الاختبار هذا. يقبع في مستودع صغير يملكه الفريقان (الحزمتان `@acme/dispatch` و`@acme/ordering` بناءا الفريقين)، ويشغّله خط أنابيب CI لكل فريق مقابل أحدث بنائه، فيخفق تغيير في أي جانب يكسر الآخر قبل الدمج. ويستخدم المثال مشغّل الاختبارات المدمج في Node.js.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { SlotService, NoCapacityError } from "@acme/dispatch";
import { SchedulingService, type Flags } from "@acme/ordering";

const enabled: Flags = { isEnabled: () => true };
const sevenPm = new Date("2026-12-12T19:00:00Z");

test("a canceled scheduled order frees its courier slot for another customer", () => {
  const dispatch = new SlotService(1);
  const ordering = new SchedulingService(dispatch, enabled);

  const first = ordering.place("ord-1", sevenPm);
  assert.throws(() => ordering.place("ord-2", sevenPm), NoCapacityError);

  ordering.cancel(first);
  const second = ordering.place("ord-2", sevenPm);
  assert.equal(second.state, "placed");
});

test("the feature stays off until both teams flip the shared toggle", () => {
  const ordering = new SchedulingService(new SlotService(5), { isEnabled: () => false });
  assert.throws(() => ordering.place("ord-3", sevenPm), /not available yet/);
});
```

لم يكن أي فريق ليستطيع كتابة الاختبار الأول وحده. إنه يشفّر النتيجة المشتركة، «لا تضيع السعة حين يلغي العملاء»، التي لا توجد إلا عبر السياقين كليهما. وحين يغيّر فريق الإرسال لاحقًا `releaseForOrder` ليتطلب رمز سبب، يخفق هذا الاختبار في خط أنابيبهم، ويذهب التغيير إلى التخطيط المشترك بدلًا من الإنتاج.

## متى تستخدمه

- حين يكون لسياقين اعتماد متبادل حقيقي: يحتاج كلٌّ منهما الآخر لتسليم نتيجة عمل مشتركة.
- حين يستطيع الفريقان التواصل بسهولة ولهما ثقافة عمل تعاونية، مثاليًا في المؤسسة نفسها ومناطق زمنية متقاربة.
- حين تعبر ميزة مهمة السياقين كليهما ويجب أن يطوّر كلاهما نموذجه لدعمها.
- حين لا يملك أي فريق سلطة طبيعية على الآخر، فتكون علاقة منبع ومصب مصطنعة.
- حين يكون الاقتران حقيقيًا لكن النماذج متميزة بما يكفي لأن يكون دمج السياقين، أو مشاركة [النواة المشتركة](../النواة-المشتركة/)، خطأ.

## متى لا تستخدمه

- حين يسري الاعتماد في اتجاه واحد. استخدم [العميل والمورّد](../العميل-والمورّد/)، أو [الممتثل](../الممتثل/) إن لم يتعاون المنبع.
- حين يكون الفريقان متباعدين في التنظيم، أو الحوافز، أو الجغرافيا، فيكون التخطيط المشترك بطيئًا ومحبطًا.
- حين تكون قيمة التكامل صغيرة. فقد تكون [الطرق المنفصلة](../الطرق-المنفصلة/) الإجابة الأفضل.
- حين يكون السياقان متشابكين لدرجة أنهما في الحقيقة نموذج واحد. ادمجهما في سياق محدود واحد وفريق واحد.
- حين يكون لديك فرق كثيرة يعتمد بعضها على بعض. فالشراكات الثنائية بين فرق كثيرة تنتج شبكة تنسيق توقف الجميع؛ أعد التفكير في الحدود أو قدّم [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُسلّم النتائج المشتركة دون أن يحجب فريق الآخر | عبء تنسيق مستمر: تخطيط مشترك، واجتماعات، وإصدارات متزامنة |
| تظهر مشكلات التكامل مبكرًا عبر الاختبارات المشتركة | يفقد كل فريق بعض الاستقلالية على جدوله |
| يحتفظ كل سياق بنموذجه وكوده | تعتمد على حسن النية؛ وتنهار إن تآكلت الثقة أو تباعدت الأولويات |
| اعتراف واضح صريح بالاعتماد المتبادل | تميل إلى ربط الفرق معًا أطول من اللازم |
| تشجع التواصل المباشر بين المطورين | لا تتوسع لفرق كثيرة |

التوتر المحوري التعاون مقابل الاستقلالية. تقايض الشراكة التدفق المستقل لكل فريق بالقدرة على تسليم شيء لم يكن أيٌّ منهما ليبنيه وحده. وتلك المقايضة ممتازة خلال فترة اكتشاف مشترك وصفقة سيئة ترتيبًا دائمًا. ويقدم *Team Topologies* نقطة مشابهة عن نمط تفاعل «التعاون»: قوي للابتكار ومكلف الاستدامة. عامل الشراكة شيئًا له عمر، وخطط للتحرك نحو علاقة أرخى بمجرد استقرار الميزة المشتركة.

## ملاحظات التنفيذ

- **اكتب الشراكة على خريطة السياقات** مع تسمية الفريقين، والهدف المشترك، وتاريخ مراجعة متوقع.
- **أتمت الاختبارات المشتركة.** اختبارات التكامل أو العقود المشتركة، المشغّلة في خطي الأنابيب كليهما، هي ما يحوّل النوايا الحسنة إلى فرض. و[التكامل المستمر](../التكامل-المستمر/) عبر قاعدتي الكود القلب التقني للنمط.
- **نسّق الإصدارات بالمفاتيح.** يتيح [مفتاح الميزة](../مفتاح-الميزة/) للفريقين النشر باستقلال مع الإصدار معًا.
- **عقدا جلسات تخطيط مشتركة قصيرة.** تكفي عادةً خانة تخطيط متكررة عابرة للفرق؛ ونادرًا ما تُحتاج اجتماعات وقوف يومية مشتركة.
- **أبقيا النماذج منفصلة.** قاوما إغراء مشاركة أصناف النطاق «لتوفير الوقت». فذلك يحوّل الشراكة إلى نواة مشتركة دون أن يقرر أحد ذلك.
- **انتبه لـ[قانون كونواي](../قانون-كونواي/).** إن ظل الفريقان يحتاجان بعضهما باستمرار، فقد يكون حد السياق المحدود في المكان الخطأ. فكّر هل ستزيل إعادة تنظيم، أو [مناورة كونواي العكسية](../مناورة-كونواي-العكسية/)، الحاجة إلى الشراكة.
- **خطط للخروج.** حين تستقر الميزة، خفّض العلاقة إلى العميل والمورّد أو خدمة مضيف مفتوح حتى يستعيد كل فريق استقلاله.

## استخدامات معروفة

- يسرد *Domain-Driven Design Reference* لـEvans (2015) الشراكة بين أنماط رسم خرائط السياقات، إلى جانب العلاقات من كتابه لعام 2003.
- يقدّم *Learning Domain-Driven Design* لـVlad Khononov الشراكة أحد أنماط التعاون لتكامل السياقات المحدودة، بجانب النواة المشتركة.
- تتضمن الورقة المختصرة لرسم خرائط السياقات من DDD Crew الشراكة نوعَ علاقة فرق لرسم خرائط السياقات.

## أنماط ذات صلة

- [النواة المشتركة](../النواة-المشتركة/): علاقة التعاون الوثيق الأخرى؛ تتشارك الفرق جزءًا من النموذج نفسه، لا المسؤولية والجدول فقط.
- [العميل والمورّد](../العميل-والمورّد/): اعتماد أحادي الاتجاه تشكّل فيه احتياجات المصب خطة المنبع؛ وكثيرًا ما تصير إليه الشراكة بمجرد استقرار الأمور.
- [الطرق المنفصلة](../الطرق-المنفصلة/): الخيار المعاكس، لا تكامل ولا تنسيق.
- [خريطة السياقات](../خريطة-السياقات/): حيث تُسجّل الشراكة وتُراجع.
- [السياق المحدود](../السياق-المحدود/): تربط الشراكات سياقين يبقيان متميزين.
- [التكامل المستمر](../التكامل-المستمر/): الممارسة التي تبقي الجانبين متكاملين باستمرار.
- [مفتاح الميزة](../مفتاح-الميزة/): يفصل النشر عن الإصدار المنسق.
- [قانون كونواي](../قانون-كونواي/): يشرح لماذا قد تشير الشراكات الدائمة إلى حدود في غير مكانها.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 14، «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 3، «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly Media، 2021، الفصل 4، «Integrating Bounded Contexts». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Matthew Skelton وManuel Pais، *Team Topologies: Organizing Business and Technology Teams for Fast Flow*، IT Revolution، 2019. <https://teamtopologies.com/book>
- DDD Crew، المرجع والورقة المختصرة «Context Mapping». <https://github.com/ddd-crew/context-mapping>
- Martin Fowler، «Continuous Integration»، martinfowler.com. <https://martinfowler.com/articles/continuousIntegration.html>
- ويكيبيديا، «Conway's law». <https://en.wikipedia.org/wiki/Conway%27s_law>
