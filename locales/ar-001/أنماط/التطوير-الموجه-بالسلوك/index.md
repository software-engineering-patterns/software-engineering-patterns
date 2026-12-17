---
title: التطوير الموجه بالسلوك
slug: التطوير-الموجه-بالسلوك
category: testing
kind: pattern
summary: اتفقوا على سلوك البرمجيات عبر أمثلة ملموسة مكتوبة بلغة الأعمال، ثم أتمتوا تلك الأمثلة مواصفاتٍ قابلة للتنفيذ.
aliases:
  - التطوير الموجه بالسلوك
  - BDD
  - المواصفات القابلة للتنفيذ
  - Behavior-Driven Development
  - Executable Specifications
tags:
  - collaboration
  - acceptance-testing
  - specification-by-example
  - agile
related:
  - التطوير-الموجه-بالاختبار
  - بافتراض-ثم-عندما-ثم
  - اللغة-المشتركة
  - نمط-السيناريو
  - كائن-الصفحة
  - هرم-الاختبار
  - الكائن-المزيّف
---
# التطوير الموجه بالسلوك

## ملخص

التطوير الموجه بالسلوك (BDD) طريقة لأهل الأعمال، والمختبرين، والمطورين للاتفاق على ما ينبغي أن تفعله ميزة بمناقشة أمثلة ملموسة، وتسجيلها بصيغة لغة بسيطة مهيكلة، وأتمتتها حتى تعمل على الكود الحقيقي. وتصبح الأمثلة [اختبارات قبول](https://en.wikipedia.org/wiki/Acceptance_testing) وتوثيقًا حيًا في الوقت نفسه. بدأ BDD إعادة صياغة للتطوير الموجه بالاختبار ونما إلى ممارسة تعاونية.

## أسماء أخرى

BDD. ووثيق الصلة بالمواصفة بالمثال والتطوير الموجه باختبارات القبول (ATDD)؛ وتتداخل الثلاثة بكثافة، ويضع BDD معظم الوزن على اللغة المشتركة والمحادثة.

## الغرض

سد الفجوة بين ما تعنيه الأعمال وما يبنيه المطورون، بجعل الأمثلة الملموسة المواصفة المشتركة وإبقاء تلك المواصفة قابلة للتنفيذ حتى لا تنجرف عن الكود.

## المشكلة

تقرر شركة حجز فنادق أن «الضيوف يستطيعون الإلغاء مجانًا حتى 48 ساعة قبل الوصول». يكتب مالك المنتج تلك الجملة في تذكرة. وينفذها المطور بفحص `checkIn - now >= 48 hours`. ويختبر المختبِر إلغاءً قبل أسبوع وآخر قبل ساعة. وتُشحن الميزة.

ثم تصل الأسئلة. هل «الوصول» هو وقت تسجيل الدخول المطبوع على الحجز (الثالثة عصرًا) أم منتصف الليل في تاريخ الوصول؟ وماذا يسترد ضيف يلغي قبل 30 ساعة: لا شيء، أم كل شيء عدا الليلة الأولى، كما يعد مركز الاتصال؟ وماذا عن ضيف في طوكيو يحجز فندقًا في لشبونة؛ ساعة من تُحتسب؟ كان لكل شخص إجابة مختلفة معقولة في رأسه، ولم تُدوّن أيٌّ منها حيث يستطيع الآخرون رؤيتها. والكود الآن يحتوي تفسيرًا، ومقال مركز المساعدة آخر، وفريق الدعم ثالثًا.

[قصة المستخدم](https://en.wikipedia.org/wiki/User_story) بقاعدة من سطر واحد عنصر نائب لمحادثة. وحين لا تحدث المحادثة، أو تحدث دون أمثلة ملموسة، تظهر سوء الفهم عيوبًا بعد الإصدار، وهو أغلى مكان لإيجادها.

## السياق والقوى المؤثرة

- **قواعد اللغة الطبيعية ملتبسة.** يبدو «حتى 48 ساعة قبل الوصول» دقيقًا حتى تسأل عن المناطق الزمنية والحدود.
- **تكشف الأمثلة الخلاف بسرعة.** كثيرًا ما يختلف من يتفقون على قاعدة مجردة حول حالة محددة.
- **لا يقرأ خبراء الأعمال الكود.** المواصفة التي لا يقرؤها إلا هم عديمة الفائدة للمطورين، والعكس صحيح بالقدر نفسه.
- **يتعفن التوثيق.** تصبح صفحات الويكي التي تصف السلوك قديمة في اليوم التالي للإصدار ما لم يفحصها شيء.
- **اختبارات الطرف إلى الطرف المؤتمتة مكلفة.** يضيف كل مثال مؤتمت عبر الواجهة وقت تشغيل وهشاشة.
- **المراسم مغرية.** قد تتبنى الفرق الأدوات وصيغة الملفات بينما تتخطى المحادثات، فتبقي كل الكلفة وتفقد الفائدة.

## الحل

اعمل بثلاث ممارسات، يسمّيها توثيق Cucumber الاكتشاف، والصياغة، والأتمتة:

1. **الاكتشاف.** قبل بناء قصة، تستكشفها مجموعة صغيرة (غالبًا شخص من المنتج، ومطور، ومختبِر، يُلقبون «الأصدقاء الثلاثة») عبر أمثلة ملموسة. تحصل كل قاعدة على أمثلة توضحها، ويُسجل كل خلاف أو مجهول سؤالًا. ورسم خرائط الأمثلة، ببطاقات ملونة للقصص، والقواعد، والأمثلة، والأسئلة، صيغة خفيفة شائعة.
2. **الصياغة.** يكتب الفريق الأمثلة الرئيسية بصيغة مهيكلة بلغة النطاق، أشيعها [بافتراض ثم عندما ثم](../بافتراض-ثم-عندما-ثم/) في Gherkin: السياق، والحدث، والنتيجة المتوقعة. وتأتي الكلمات من نطاق الأعمال، ويُفضّل أن تكون [اللغة المشتركة](../اللغة-المشتركة/) للفريق.
3. **الأتمتة.** يربط المطورون كل خطوة بالكود عبر *تعريفات الخطوات*، فتعمل السيناريوهات اختبارات. وتُكتب عادةً قبل كود الإنتاج، فتفشل أولًا وتوجه التطوير، تمامًا كما في [التطوير الموجه بالاختبار](../التطوير-الموجه-بالاختبار/)، لكن على مستوى سلوك الأعمال.

المشاركون:

- **ملفات الميزات**: المواصفات، مقروءة للجميع، تحت التحكم بالإصدارات بجوار الكود.
- **تعريفات الخطوات**: لاصق رقيق يعيّن نص كل خطوة إلى استدعاءات في التطبيق.
- **سياق الاختبار («العالم»)**: حالة لكل سيناريو مشتركة بين الخطوات، يُعاد بناؤها جديدة لكل سيناريو.
- **سائق التطبيق**: كيف تصل تعريفات الخطوات إلى النظام، ويُفضّل عبر طبقة نطاق أو خدمة لا عبر الواجهة.
- **المشغّل والتقرير**: ينفذ السيناريوهات وينشر النتائج توثيقًا حيًا.

صاغ Dan North المصطلح أثناء تعليمه التطوير الموجه بالاختبار، بعد أن لاحظ أن كلمة «اختبار» ظلت توجه الناس نحو الأسئلة الخطأ. وساعد الحديث عن «السلوك» وتسمية الاختبارات جملًا («ينبغي أن يرد المبلغ كاملًا حين...») المطورين على التركيز على ما ينبغي أن يفعله الكود.

## البنية

```mermaid
flowchart LR
    Story[User story] --> Discovery[Discovery: three amigos and examples]
    Discovery --> Questions[Open questions to the business]
    Questions --> Discovery
    Discovery --> Formulation[Formulation: Gherkin scenarios]
    Formulation --> Steps[Step definitions]
    Steps --> App[Application via domain or API layer]
    App --> Report[Results as living documentation]
    Report --> Discovery
```

يتدفق العمل من اليسار إلى اليمين لكل قصة، لكنه يعود باستمرار. يولّد الاكتشاف أسئلة تذهب إلى الأعمال وتعود أمثلة إضافية. وتُؤتمت السيناريوهات المصاغة عبر تعريفات خطوات تستدعي التطبيق، وتبلّغ النتائج أي السلوكيات تعمل. وحين يتغير السلوك لاحقًا، تبدأ المحادثة من جديد من السيناريوهات، التي تكون حينها أدق وصف موجود للنظام.

## مثال

أنتجت جلسة الاكتشاف للإلغاءات ثلاث قواعد، لكلٍّ منها أمثلة، وسؤالًا واحدًا أُجيب: تُقاس المواعيد النهائية من وقت تسجيل الدخول على الحجز، بالوقت المطلق. هذه الصياغة:

```gherkin
Feature: Refunds for canceled bookings
  Guests who cancel get a refund that depends on how close to check-in they cancel.

  Rule: Cancellations 48 hours or more before check-in are refunded in full

    Example: Ana cancels three days ahead
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-07T09:00:00Z"
      Then Ana is refunded 420.00 USD

    Example: Exactly 48 hours ahead still counts as free cancellation
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-08T15:00:00Z"
      Then Ana is refunded 420.00 USD

  Rule: Later cancellations forfeit the first night

    Example: Ben cancels the evening before
      Given Ben has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ben cancels at "2026-07-09T18:00:00Z"
      Then Ben is refunded 280.00 USD

  Rule: Nothing is refunded once check-in time has passed

    Example: Cara cancels after check-in time
      Given Cara has booked 2 nights at 200.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Cara cancels at "2026-07-10T16:00:00Z"
      Then Cara is refunded 0.00 USD
```

يسمّي كل مثال شخصًا، وسعرًا ملموسًا، ووقتًا دقيقًا، وتُدوّن الحالة الحدية التي سببت الجدال. والمثال الثاني وحده كان سيمنع الالتباس الأصلي.

كود النطاق TypeScript عادي. تعيش قواعد الاسترداد في دالة نقية واحدة:

```typescript
// src/cancellation.ts
const HOUR_MS = 3_600_000;
export const FREE_CANCELLATION_HOURS = 48;

export interface Booking {
  id: string;
  guest: string;
  checkIn: Date;
  nights: number;
  nightlyRateCents: number;
  status: "confirmed" | "canceled";
}

export interface PaymentGateway {
  refund(bookingId: string, amountCents: number): Promise<void>;
}

export interface BookingRepository {
  findByGuest(guest: string): Promise<Booking | undefined>;
  save(booking: Booking): Promise<void>;
}

export function refundCents(booking: Booking, canceledAt: Date): number {
  const hoursBeforeCheckIn = (booking.checkIn.getTime() - canceledAt.getTime()) / HOUR_MS;
  if (hoursBeforeCheckIn >= FREE_CANCELLATION_HOURS) return booking.nights * booking.nightlyRateCents;
  if (hoursBeforeCheckIn > 0) return (booking.nights - 1) * booking.nightlyRateCents;
  return 0;
}

export class CancellationService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly payments: PaymentGateway,
  ) {}

  async cancel(guest: string, canceledAt: Date): Promise<number> {
    const booking = await this.bookings.findByGuest(guest);
    if (!booking || booking.status === "canceled") throw new Error(`No active booking for ${guest}`);
    const refund = refundCents(booking, canceledAt);
    if (refund > 0) await this.payments.refund(booking.id, refund);
    await this.bookings.save({ ...booking, status: "canceled" });
    return refund;
  }
}
```

تستخدم الأتمتة Cucumber.js. يبني عالم مخصص خدمة جديدة لكل سيناريو، موصولة بمتعاونين في الذاكرة (كلٌّ منهم [الكائن المزيّف](../الكائن-المزيّف/))، فتعمل السيناريوهات في ملّي ثوانٍ دون قاعدة بيانات أو مزود دفع:

```typescript
// features/support/world.ts
import { setWorldConstructor, World, type IWorldOptions } from "@cucumber/cucumber";
import {
  CancellationService,
  type Booking,
  type BookingRepository,
  type PaymentGateway,
} from "../../src/cancellation.js";

class InMemoryBookings implements BookingRepository {
  private readonly byGuest = new Map<string, Booking>();
  async findByGuest(guest: string) { return this.byGuest.get(guest); }
  async save(booking: Booking) { this.byGuest.set(booking.guest, booking); }
}

class RecordingPayments implements PaymentGateway {
  readonly refunds: { bookingId: string; amountCents: number }[] = [];
  async refund(bookingId: string, amountCents: number) { this.refunds.push({ bookingId, amountCents }); }
}

export class BookingWorld extends World {
  readonly bookings = new InMemoryBookings();
  readonly payments = new RecordingPayments();
  readonly cancellations = new CancellationService(this.bookings, this.payments);
  readonly refundedCents = new Map<string, number>();

  constructor(options: IWorldOptions) {
    super(options);
  }
}

setWorldConstructor(BookingWorld);
```

```typescript
// features/step_definitions/cancellation.steps.ts
import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import type { BookingWorld } from "../support/world.js";

const toCents = (amount: number) => Math.round(amount * 100);

Given(
  "{word} has booked {int} nights at {float} USD per night, checking in at {string}",
  async function (this: BookingWorld, guest: string, nights: number, rate: number, checkIn: string) {
    await this.bookings.save({
      id: `bk-${guest.toLowerCase()}`,
      guest,
      checkIn: new Date(checkIn),
      nights,
      nightlyRateCents: toCents(rate),
      status: "confirmed",
    });
  },
);

When("{word} cancels at {string}", async function (this: BookingWorld, guest: string, at: string) {
  this.refundedCents.set(guest, await this.cancellations.cancel(guest, new Date(at)));
});

Then("{word} is refunded {float} USD", function (this: BookingWorld, guest: string, amount: number) {
  assert.equal(this.refundedCents.get(guest), toCents(amount));
});
```

تخدم ثلاثة تعريفات خطوات الأمثلة الأربعة كلها، ولا تحتاج الأمثلة الجديدة عادةً أي كود جديد إطلاقًا. وتتجاوز السيناريوهات الواجهة عمدًا. وتفحص مجموعة منفصلة أصغر بكثير من اختبارات المتصفح أن زر الإلغاء يستدعي هذه الخدمة، ما يبقي المجموعة متسقة مع [هرم الاختبار](../هرم-الاختبار/).

## متى تستخدمه

- ميزات بقواعد أعمال قد يفسرها الناس بشكل مختلف بشكل معقول: التسعير، والأهلية، والاستردادات، والامتثال، وسير العمل.
- فرق يكون فيها المنتج، والاختبار، والتطوير أشخاصًا مختلفين يحتاجون تعريفًا مشتركًا قابلًا للفحص لـ«المنجز».
- نطاقات بقواعد تنظيمية أو تعاقدية، حيث تتضاعف الأمثلة القابلة للتنفيذ دليلًا وتوثيقًا.
- حين يتبين مرارًا أن العيوب سوء فهم لا أخطاء برمجة.
- أنظمة طويلة العمر يجب أن يبقى سلوكها موثقًا مع مجيء الناس وذهابهم.

## متى لا تستخدمه

- حين لن يشارك أي صاحب مصلحة من الأعمال في الاكتشاف. فـGherkin الذي يكتبه المطورون وحدهم، للمطورين وحدهم، طريقة أبطأ لكتابة اختبارات الوحدات.
- للسلوك التقني بلا معنى أعمال، مثل سياسات إعادة المحاولة، أو التخزين المؤقت، أو حالات التحليل الحدية؛ تلائم اختبارات الوحدات العادية أو [الاختبار القائم على الخصائص](../الاختبار-القائم-على-الخصائص/) أفضل.
- لتركيبات المدخلات الشاملة. توضح دزينة أمثلة توضيحية قاعدة؛ ويحجبها مئتا صف في جدول.
- حين يجب أن يعمل كل سيناريو عبر المتصفح. ذلك يحوّل التوثيق الحي إلى [مخروط الآيس كريم](../مخروط-الآيس-كريم/) بطيء متقلب.
- في الفرق الصغيرة جدًا حيث مالك المنتج والمطور الشخص نفسه والقواعد بسيطة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يكشف سوء الفهم قبل كتابة الكود | يتطلب وقتًا منتظمًا من أهل الأعمال |
| تبقى المواصفات دقيقة لأنها تُنفَّذ | لاصق تعريفات الخطوات كود إضافي للصيانة |
| مقروء لغير المبرمجين؛ ويتضاعف توثيقًا | السيناريوهات المكتوبة بشكل سيئ (نقرات واجهة، وتفاصيل تقنية) هشة وغير مقروءة |
| يشجع لغة النطاق في الكود والمحادثة | قد تصبح الأدوات الهدف، مستبدلة المحادثات التي يُقصد دعمها |
| يعطي تعريفًا واضحًا مشتركًا للمنجز | السيناريوهات العاملة عبر الواجهة بطيئة ومتقلبة |

التوتر المحوري بين المحادثة والأتمتة. تأتي قيمة BDD غالبًا من الاكتشاف، من جدال الناس حول مثال ملموس قبل أن يكتب أحد الكود. وتأتي الكلفة غالبًا من الأتمتة: تعريفات الخطوات، وبيئات الاختبار، وصيانة المجموعة. والفرق التي تؤتمت دون حديث تدفع الكلفة وتفوّت القيمة. والفرق التي تتحدث دون أتمتة تحصل على الوضوح مرة وتشاهد الأمثلة تنجرف عن الكود. أبقِ السيناريوهات قليلة، وتصريحية، ومركزة على الأعمال، وأتمتها تحت الواجهة.

## ملاحظات التنفيذ

- **اكتب تصريحيًا.** «عندما تلغي آنا في ...» يصف النية؛ و«عندما أنقر زر الإلغاء» يصف واجهة ستتغير. ادفع الآليات إلى تعريفات الخطوات أو طبقة [نمط السيناريو](../نمط-السيناريو/) أو [كائن الصفحة](../كائن-الصفحة/).
- **سلوك واحد لكل سيناريو.** السيناريو بخمس خطوات When سكربت، لا مواصفة.
- **أعد ضبط الحالة لكل سيناريو.** ينشئ Cucumber عالمًا جديدًا لكل سيناريو؛ أبقِه هكذا وتجنب التجهيزات المشتركة.
- **استخدم القواعد والأمثلة، لا جدران الجداول.** تجمع الكلمة المفتاحية `Rule` في Gherkin الأمثلة تحت قاعدة الأعمال التي توضحها.
- **أبقِ اللاصق رقيقًا.** تترجم تعريفات الخطوات الكلمات إلى استدعاءات. والمنطق في تعريفات الخطوات كود اختبار غير مختبر.
- **ميّز الأجزاء.** [بافتراض ثم عندما ثم](../بافتراض-ثم-عندما-ثم/) صيغة لمثال واحد؛ وBDD الممارسة كاملة من اكتشاف، وصياغة، وأتمتة. تستطيع كتابة اختبارات وحدات بصيغة بافتراض-عندما-ثم دون ممارسة BDD، وتستطيع ممارسة اكتشاف BDD دون Gherkin إطلاقًا.

## استخدامات معروفة

- بنى Dan North أداة JBehave، أول إطار BDD، لـJava.
- نشرت Cucumber، المكتوبة أصلًا بـRuby بواسطة Aslak Hellesøy، صيغة Gherkin ولها الآن تنفيذات رسمية لعدة لغات، منها JavaScript وJava.
- تنفذ behave (لـPython)، وReqnroll وسابقتها SpecFlow (لـ.NET)، وSerenity BDD (لـJava) النموذج نفسه.
- استعارت RSpec وJasmine مفردات BDD (`describe`، و`it`، و`should`)، التي تبقى في معظم مشغّلات اختبارات JavaScript.

## أنماط ذات صلة

- [التطوير الموجه بالاختبار](../التطوير-الموجه-بالاختبار/): أصل BDD؛ يقود التطوير الموجه بالاختبار تصميم الكود، ويقود BDD الاتفاق على السلوك.
- [بافتراض ثم عندما ثم](../بافتراض-ثم-عندما-ثم/): صيغة السيناريو التي تستخدمها معظم فرق BDD.
- [اللغة المشتركة](../اللغة-المشتركة/): مفردات النطاق المشتركة التي ينبغي أن تُكتب بها السيناريوهات.
- [نمط السيناريو](../نمط-السيناريو/): يهيكل طبقة الأتمتة حول الفاعلين والمهام.
- [كائن الصفحة](../كائن-الصفحة/): يخفي آليات الواجهة حين يجب أن تقود السيناريوهات واجهة مستخدم.
- [هرم الاختبار](../هرم-الاختبار/): يبقي معظم السيناريوهات المؤتمتة تحت الواجهة.
- [الكائن المزيّف](../الكائن-المزيّف/): تنفيذات عاملة خفيفة تدع السيناريوهات تعمل بسرعة.

## المراجع وقراءات إضافية

- Dan North، «Introducing BDD»، نُشر أولًا في مجلة *Better Software*، مارس 2006. <https://dannorth.net/blog/introducing-bdd/>
- Gojko Adzic، *Specification by Example: How Successful Teams Deliver the Right Software*، Manning، 2011. <https://www.manning.com/books/specification-by-example>
- Matt Wynne وAslak Hellesøy، مع Steve Tooke، *The Cucumber Book: Behaviour-Driven Development for Testers and Developers*، الطبعة الثانية، Pragmatic Bookshelf، 2017. <https://pragprog.com/titles/hwcuc2/the-cucumber-book-second-edition/>
- John Ferguson Smart وJan Molak، *BDD in Action*، الطبعة الثانية، Manning، 2023. <https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler، «GivenWhenThen»، martinfowler.com، 2013. <https://martinfowler.com/bliki/GivenWhenThen.html>
- Martin Fowler، «SpecificationByExample»، martinfowler.com. <https://martinfowler.com/bliki/SpecificationByExample.html>
- Cucumber، «Behaviour-Driven Development». <https://cucumber.io/docs/bdd/>
- Cucumber، «Gherkin Reference». <https://cucumber.io/docs/gherkin/reference/>
- ويكيبيديا، «Behavior-driven development». <https://en.wikipedia.org/wiki/Behavior-driven_development>
