---
title: الكائن المتواضع
slug: الكائن-المتواضع
category: testing
kind: pattern
summary: انقل المنطق خارج الكود الصعب الاختبار (واجهة المستخدم، والمؤقتات، واستدعاءات الأطر الراجعة، والإدخال والإخراج) إلى مكوّن منفصل سهل الاختبار، تاركًا خلفه غلافًا رقيقًا أبسط من أن يحتاج اختبارات.
aliases:
  - الكائن المتواضع
  - مربع الحوار المتواضع
  - الملف التنفيذي المتواضع
  - العرض المتواضع
  - Humble Object
  - Humble Dialog
  - Humble Executable
  - Humble View
tags:
  - testability
  - unit-testing
  - separation-of-concerns
  - boundaries
related:
  - نواة-وظيفية-غلاف-أمري
  - العرض-السلبي
  - النموذج-والعرض-والمقدِّم
  - المعمارية-السداسية
  - بديل-الاختبار
  - نقطة-الفصل
  - حقن-التبعيات
  - نموذج-العرض-التقديمي
---
# الكائن المتواضع

## ملخص

بعض الكود صعب الاختبار بسبب مكان تشغيله: داخل إطار واجهة مستخدم، أو على مؤقت، أو في استدعاء راجع لطابور رسائل، أو خلف معاملة قاعدة بيانات. يقسم نمط الكائن المتواضع مثل هذا المكوّن إلى قسمين. تنتقل كل القرارات إلى كائن أو دالة عادية تستطيع اختبارها بسرعة ومباشرة. وما يبقى عند الحد، الكائن المتواضع، لا يفعل إلا جمع المدخلات، واستدعاء المنطق، وتطبيق النتيجة، ويُبقى بسيطًا إلى حد أنه بالكاد يحتاج اختبارًا.

## أسماء أخرى

مربع الحوار المتواضع (Humble Dialog)، من مقال Michael Feathers عام 2002 «The Humble Dialog Box»، الذي طبّق الفكرة على مربعات حوار سطح المكتب. وعمّمها Gerard Meszaros في *xUnit Test Patterns* وسمّى متغيرات مثل مربع الحوار المتواضع، والملف التنفيذي المتواضع (Humble Executable)، ومتحكم المعاملات المتواضع. والعرض المتواضع (Humble View) شائع في نقاشات معمارية واجهات المستخدم.

## الغرض

جعل المنطق قابلًا للاختبار حين يكون مقترنًا بإحكام ببيئة بطيئة، أو غير متزامنة، أو محرجة البناء في اختبار، بفصل ذلك المنطق عن الكود المرتبط بالبيئة الذي يستضيفه.

## المشكلة

ترسل عيادة طبية تذكيرات بالرسائل النصية قبل المواعيد: واحدًا قبل 24 ساعة وواحدًا قبل ساعتين. وتعمل مهمة مجدولة كل خمس دقائق. تبدو النسخة الأولى هكذا:

```typescript
cron.schedule("*/5 * * * *", async () => {
  const { rows } = await db.query("select * from appointments where starts_at < now() + interval '25 hours'");
  for (const appt of rows) {
    const hoursLeft = (appt.starts_at.getTime() - Date.now()) / 3_600_000;
    if (appt.status === "canceled" || !appt.phone) continue;
    if (hoursLeft <= 24 && !(await alreadySent(appt.id, 24))) { /* format, send, record */ }
    if (hoursLeft <= 2 && !(await alreadySent(appt.id, 2))) { /* format, send, record */ }
  }
});
```

تعيش قواعد الأعمال داخل استدعاء cron راجع، ممزوجة بـSQL، وساعة النظام، وعميل رسائل نصية. ولاختبار «لا ترسل تذكير الأربع والعشرين ساعة إن حُجز الموعد قبل ثلاث ساعات فقط» تحتاج قاعدة بيانات بتجهيزات، وخادم رسائل نصية مزيفًا، وطريقة لإطلاق الاستدعاء الراجع، وتحكمًا في `Date.now()`. يستغرق كل اختبار ثوانيَ وهو هش. فيكتب الفريق ثلاثة اختبارات، وتُشحن إلى الإنتاج العلة التي يتلقى فيها المرضى الذين يحجزون متأخرين رسالتين في دقيقة واحدة.

ويظهر الشكل نفسه في كل مكان: مكوّن React يحسب الخصومات داخل معالج حدث، ومعالج Lambda يتحقق ويوجّه داخل الاستدعاء الراجع للإطار، ومستهلك رسائل يقرر إعادات المحاولة داخل معالج عميل الوسيط. المنطق بسيط. والبيئة تجعل الوصول إليه مكلفًا.

## السياق والقوى المؤثرة

- **بعض البيئات تقاوم الاختبارات.** تحتاج أدوات واجهة المستخدم، والمجدولات، والخوادم، ووسطاء الرسائل، والمعاملات إعدادًا ثقيلًا، أو وقتًا حقيقيًا، أو بنية تحتية حقيقية.
- **يستحق المنطق اختبارات سريعة.** لقرارات الأعمال حالات كثيرة وتتغير كثيرًا؛ وتحتاج اختبارات رخيصة شاملة.
- **قد تغطي المحاكيات المشكلة.** تتيح لك محاكاة الإطار الاختبار، لكن الاختبارات تقترن بتفاصيل الإطار وتظل تشغّل المنطق في مضيف محرج.
- **لا يزال كود الحد يجب أن يوجد.** شيء ما يجب أن يقرأ الساعة، ويستعلم قاعدة البيانات، ويرسل الرسالة.
- **لا يزال التكامل مهمًا.** إخراج المنطق لا يثبت أن التوصيل يعمل؛ لا تزال تحتاج بضعة اختبارات عبر الحد الحقيقي.
- **الإفراط في التقسيم يكلّف المقروئية.** فصل كل معالج من سطرين إلى مكوّنين يجعل الكود البسيط أصعب متابعة.

## الحل

قسّم المكوّن الصعب الاختبار إلى جزأين:

- **المنطق القابل للاختبار**: دالة أو كائن عادي يستقبل كل ما يحتاجه معاملات (البيانات، والوقت الحالي، والضبط) ويعيد القرارات قيمًا (ما يُرسل، وما يُعرض، وما يُثبّت). لا يعرف شيئًا عن الإطار.
- **الكائن المتواضع**: الجزء الذي يجب أن يعيش في البيئة المحرجة. يجمع المدخلات من البيئة، ويستدعي المنطق، وينفذ القرارات المعادة. ولا يحتوي شروطًا تستحق الاختبار؛ ومثاليًا يكون كودًا مستقيمًا.

المشاركون:

- **البيئة**: الإطار، أو المجدول، أو أداة واجهة المستخدم، أو البنية التحتية التي تستدعي الكائن المتواضع.
- **الكائن المتواضع**: محوّل رقيق بين البيئة والمنطق.
- **مكوّن المنطق**: القرارات المستخرجة، مختبرة مباشرة بـ[اختبارات وحدات](https://en.wikipedia.org/wiki/Unit_testing) سريعة.
- **قيم القرار**: بيانات عادية يعيدها المنطق ويطبقها الكائن المتواضع، مثل قائمة تذكيرات للإرسال أو نموذج عرض للإظهار.

هناك طريقتان لوصل الجزأين. في الأولى، يعيد المنطق قيمًا ويتصرف الكائن المتواضع بناءً عليها، ما يجعل المنطق دالة نقية ولا يحتاج [بديل الاختبار](../بديل-الاختبار/) إطلاقًا. وفي الثانية، يستدعي المنطق الكائن المتواضع راجعًا عبر واجهة (`view.showError(...)`)، وتستبدل الاختبارات عرضًا مزيفًا. يصف Meszaros الاثنتين؛ والأولى عادةً أسهل اختبارًا واستدلالًا.

علاقته بالمدخلات المشابهة:

- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/) أسلوب معماري يدفع كل الآثار الجانبية إلى غلاف خارجي عبر برنامج كامل. والكائن المتواضع خطوة محلية بدافع الاختبار تستطيع القيام بها عند أي حد محرج منفرد، ولا يلزم أن يكون المنطق المستخرج وظيفيًا نقيًا.
- [العرض السلبي](../العرض-السلبي/) و[النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) هما الكائن المتواضع مطبقًا على واجهات المستخدم: يصبح العرض متواضعًا، ويحمل المقدّم المنطق.
- في [المعمارية السداسية](../المعمارية-السداسية/)، تلعب المحوّلات الدور المتواضع حول نواة قابلة للاختبار.

## البنية

```mermaid
flowchart LR
    Env["Environment<br/>(scheduler, UI, broker)"] --> H["Humble object<br/>gather, call, apply"]
    H -->|inputs as plain data| L["Logic<br/>pure decisions"]
    L -->|decisions as plain data| H
    H --> IO["Side effects<br/>(DB, SMS, DOM)"]
    T["Fast unit tests"] --> L
    IT["Few integration tests"] -.-> H
```

تستدعي البيئة الكائن المتواضع. ويقرأ الكائن المتواضع ما يحتاجه، ويسلّمه للمنطق بيانات عادية، ويستلم بيانات عادية بالمقابل، ويطبقها. وتستهدف اختبارات الوحدات السريعة المنطق مباشرة وتغطي كل قاعدة. وعدد قليل من اختبارات التكامل الأبطأ يمرّن الكائن المتواضع لفحص التوصيل.

## مثال

أولًا، المنطق المستخرج. يأخذ المواعيد، ومجموعة التذكيرات المرسلة أصلًا، والوقت الحالي، وسياسة، ويعيد التذكيرات المطلوب إرسالها. لا يلمس ساعة، أو قاعدة بيانات، أو شبكة.

```typescript
// reminders/plan.ts
export interface Appointment {
  id: string;
  patientFirstName: string;
  phone: string | null;
  startsAt: Date;
  timeZone: string; // IANA zone of the clinic, for example "America/Chicago"
  status: "booked" | "canceled";
}

export interface ReminderPolicy {
  leadTimesHours: readonly number[]; // for example [24, 2]
}

export interface Reminder {
  key: string; // appointmentId:leadHours, used for idempotency
  appointmentId: string;
  phone: string;
  message: string;
}

const HOUR_MS = 3_600_000;

export function planReminders(
  appointments: readonly Appointment[],
  alreadySent: ReadonlySet<string>,
  now: Date,
  policy: ReminderPolicy,
): Reminder[] {
  const reminders: Reminder[] = [];
  const leads = [...policy.leadTimesHours].sort((a, b) => a - b); // closest first

  for (const appt of appointments) {
    if (appt.status !== "booked" || !appt.phone) continue;
    const msUntilStart = appt.startsAt.getTime() - now.getTime();
    if (msUntilStart <= 0) continue;

    // Only the closest due reminder matters; a late booking should not get two texts at once.
    const due = leads.find((lead) => msUntilStart <= lead * HOUR_MS);
    if (due === undefined) continue;

    const key = `${appt.id}:${due}`;
    if (alreadySent.has(key)) continue;

    const time = new Intl.DateTimeFormat("en-US", {
      timeZone: appt.timeZone, weekday: "long", hour: "numeric", minute: "2-digit",
    }).format(appt.startsAt);
    reminders.push({
      key,
      appointmentId: appt.id,
      phone: appt.phone,
      message: `Hi ${appt.patientFirstName}, this is a reminder of your appointment on ${time}. Reply C to cancel.`,
    });
  }
  return reminders;
}
```

بعد ذلك، الكائن المتواضع. يقرأ الساعة وقاعدة البيانات، ويستدعي المنطق، ويرسل. هناك حلقة واحدة ولا قرارات أعمال.

```typescript
// reminders/job.ts
import { planReminders, type Appointment } from "./plan";

interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<{ rows: Row[] }>;
}
interface SmsClient {
  send(to: string, body: string): Promise<void>;
}

export async function runReminderJob(db: Db, sms: SmsClient, now: Date = new Date()): Promise<number> {
  const { rows: appointments } = await db.query<Appointment>(
    `select id, patient_first_name as "patientFirstName", phone, starts_at as "startsAt",
            time_zone as "timeZone", status
       from appointments where starts_at between $1 and $1::timestamptz + interval '25 hours'`,
    [now],
  );
  const { rows: sent } = await db.query<{ key: string }>(
    "select key from reminders_sent where sent_at > $1::timestamptz - interval '2 days'", [now],
  );

  const reminders = planReminders(appointments, new Set(sent.map((r) => r.key)), now, { leadTimesHours: [24, 2] });

  for (const reminder of reminders) {
    await sms.send(reminder.phone, reminder.message);
    await db.query("insert into reminders_sent (key, sent_at) values ($1, $2) on conflict do nothing", [reminder.key, now]);
  }
  return reminders.length;
}

// Wiring, at the process entry point:
// cron.schedule("*/5 * * * *", () => runReminderJob(pool, smsClient));
```

اختبارات القواعد سريعة، ومتزامنة، ولا تحتاج بدائل. والوقت مجرد معامل.

```typescript
// reminders/plan.test.ts
import { describe, expect, it } from "vitest";
import { planReminders, type Appointment } from "./plan";

const policy = { leadTimesHours: [24, 2] } as const;
const now = new Date("2026-04-13T15:00:00Z");
const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3_600_000);

const appointment = (overrides: Partial<Appointment> = {}): Appointment => ({
  id: "appt-1", patientFirstName: "Sam", phone: "+15555550100",
  startsAt: hoursFromNow(20), timeZone: "America/Chicago", status: "booked", ...overrides,
});

describe("planReminders", () => {
  it("sends the 24-hour reminder once the window opens", () => {
    const [reminder] = planReminders([appointment()], new Set(), now, policy);
    expect(reminder?.key).toBe("appt-1:24");
    expect(reminder?.message).toContain("Tuesday");
  });

  it("sends only the 2-hour reminder for a late booking", () => {
    const reminders = planReminders([appointment({ startsAt: hoursFromNow(1.5) })], new Set(), now, policy);
    expect(reminders.map((r) => r.key)).toEqual(["appt-1:2"]);
  });

  it("does not resend a reminder that was already sent", () => {
    expect(planReminders([appointment()], new Set(["appt-1:24"]), now, policy)).toEqual([]);
  });

  it("skips canceled appointments and patients without a phone", () => {
    const appts = [appointment({ status: "canceled" }), appointment({ id: "appt-2", phone: null })];
    expect(planReminders(appts, new Set(), now, policy)).toEqual([]);
  });

  it("sends nothing for appointments that have already started", () => {
    expect(planReminders([appointment({ startsAt: hoursFromNow(-0.5) })], new Set(), now, policy)).toEqual([]);
  });
});
```

أصبحت علة الحجز المتأخر من بيان المشكلة اختبارًا من سطر واحد يعمل في ملّي ثانية. ويحصل `runReminderJob` المتواضع على اختبار تكامل أو اثنين مقابل قاعدة بيانات اختبار حقيقية وعميل رسائل نصية مزيف، لفحص أن SQL والتوصيل صحيحان.

## متى تستخدمه

- يعيش المنطق داخل استدعاء راجع لإطار، أو معالج حدث واجهة مستخدم، أو مهمة مجدولة، أو معالج دون خادم، أو مستهلك رسائل، ويتطلب اختباره بدء تلك البيئة.
- تعتمد الاختبارات على الوقت الحقيقي، أو الخيوط، أو التسليم غير المتزامن، وهي بطيئة أو متقلبة بسبب ذلك.
- تجد نفسك تحاكي دواخل إطار للوصول إلى بضعة أسطر من قواعد الأعمال.
- يمزج مكوّن واجهة مستخدم العرض بحسابات أو تحقق يستحق اختبارات شاملة.
- تضيف اختبارات إلى كود موروث وتحتاج طريقة آمنة تدريجية لسحب القواعد من مضيف غير قابل للاختبار.

## متى لا تستخدمه

- ليس للمكوّن منطق حقيقي؛ هو فقط يوصل إطارًا بخدمة. تقسيمه يضيف ملفًا ولا قيمة اختبارية.
- البيئة رخيصة الاختبار أصلًا، مثل إطار دوال نقية أو مكتبة واجهة مستخدم باختبار مكونات سريع وموثوق.
- المخاطرة المثيرة للاهتمام هي التكامل نفسه (صحة SQL، وضبط الإطار)؛ وإخراج المنطق لا يختبر ذلك، فاستثمر في اختبارات التكامل بدلًا من ذلك.
- سيتطلب الإخراج تمرير قدر كبير من حالة البيئة عبر الحد حتى يصبح مكوّن المنطق مرآة للإطار.
- الكود نموذج أولي قصير العمر لن يسترد فيه الاستثمار في الاختبار.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحصل المنطق على اختبارات سريعة، وحتمية، وشاملة | مكوّنان حيث كان واحد |
| تحتاج الاختبارات بدائل اختبار قليلة أو لا شيء | لا يزال الجزء المتواضع يحتاج بعض اختبارات التكامل |
| يصبح الوقت، والعشوائية، والإدخال والإخراج مدخلات صريحة | تعيين البيانات عبر الحد يضيف كودًا |
| يصبح المنطق قابلًا لإعادة الاستخدام في مضيفين آخرين (سطر أوامر، وواجهة برمجية، ومهمة) | قد يتسرب المنطق عائدًا إلى الجانب المتواضع مع الوقت |
| يجعل الحد بين السياسة والآلية مرئيًا | يجزّئ الإفراط في الاستخدام الكود البسيط إلى طبقات لا حاجة لها |

التوتر المحوري في مدى تواضع «المتواضع». لا يعمل النمط إلا إن كان كود الحد بسيطًا إلى حد أن عدم اختباره بالوحدات مخاطرة معقولة. وكل شرط يتسلل عائدًا إلى الغلاف («فقط تخطَّ هذه الحالة هنا») منطق فرّ من اختباراته. قاعدة عملية: إن أمكن لسطر في الكائن المتواضع أن يكون خاطئًا بطريقة لن يلتقطها اختبار تكامل في التشغيل الأول، فهو ينتمي إلى مكوّن المنطق.

## ملاحظات التنفيذ

- **مرر الوقت بيانات.** اقرأ الساعة مرة في الكائن المتواضع ومرر `now`. والأمر نفسه للأرقام العشوائية، ومتغيرات البيئة، والضبط.
- **أعد القرارات، لا الآثار.** قائمة تذكيرات، أو نموذج عرض، أو كائن أمر أسهل في التأكيد عليه من استدعاءات لمحاكٍ.
- **أبقِ الغلاف مستقيمًا.** لا بأس بالحلقات على القرارات المعادة؛ أما التفرعات القائمة على قواعد الأعمال فلا.
- **اجعل الآثار متساوية القوة.** قد ينهار الكائن المتواضع في منتصف تطبيق القرارات. ومفاتيح مثل `appt-1:24` مع `on conflict do nothing` تبقي إعادة التشغيل آمنة.
- **اختبر الغلاف باعتدال لكن حقًا.** يلتقط اختبار تكامل أو اثنان مقابل بنية تحتية حقيقية أخطاء التوصيل والاستعلامات التي لن تلتقطها اختبارات الوحدات أبدًا.
- **استخدمه تقنيةً للكود الموروث.** تقترن تقنيتا [نقطة الفصل](../نقطة-الفصل/) والإنبات لدى Michael Feathers بشكل طبيعي بالكائن المتواضع: أخرج المنطق أولًا، ثم انمِّ الاختبارات حوله.
- **احقن الاعتماديات عند الحافة.** يستقبل الكائن المتواضع قاعدة بياناته وعملاءه عبر المعاملات أو [حقن التبعيات](../حقن-التبعيات/)، ما يسهّل أيضًا إعداد اختبارات تكامله.
- **لواجهات المستخدم، اختر نمط عرض.** [العرض السلبي](../العرض-السلبي/)، و[نموذج العرض التقديمي](../نموذج-العرض-التقديمي/)، و[النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) طرق راسخة لجعل العرض متواضعًا.

## استخدامات معروفة

- تبقي أطر Model-View-Presenter وModel-View-ViewModel، على منصات سطح المكتب والهاتف، العروض متواضعة حتى يمكن اختبار المقدّمين ونماذج العرض بالوحدات.
- يصف كتاب Robert C. Martin *Clean Architecture* المقدّمين والعروض تطبيقًا لنمط الكائن المتواضع عند الحدود المعمارية.
- توصي إرشادات الحوسبة دون خادم لمنصات مثل AWS Lambda عادةً بإبقاء المعالج رقيقًا ونقل المنطق إلى وحدات قابلة للاختبار منفصلة، وهذا النمط مطبقًا على معالجات الدوال.
- نشر حديث Gary Bernhardt «Boundaries» أسلوب النواة الوظيفية والغلاف الأمري الوثيق الصلة، المبني على الفصل نفسه.

## أنماط ذات صلة

- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): التقسيم نفسه مطبقًا أسلوبًا على مستوى المعمارية بنواة نقية.
- [العرض السلبي](../العرض-السلبي/): عرض متواضع يقوده المقدّم بالكامل.
- [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/): نمط العرض الذي ينقل منطق الواجهة خارج العرض المتواضع.
- [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/): حالة العرض ومنطقه في نموذج قابل للاختبار، مع عرض رقيق يرتبط به.
- [المعمارية السداسية](../المعمارية-السداسية/): المحوّلات كائنات متواضعة حول نواة تطبيق قابلة للاختبار.
- [بديل الاختبار](../بديل-الاختبار/): مطلوب حين يستدعي المنطق الجانب المتواضع راجعًا؛ ويمكن تجنبه حين يعيد قيمًا.
- [نقطة الفصل](../نقطة-الفصل/): مفهوم الكود الموروث للأماكن التي تستطيع فيها تعديل السلوك للاختبارات، وكثيرًا ما ينشئها هذا التقسيم.
- [حقن التبعيات](../حقن-التبعيات/): يقدم البنية التحتية للكائن المتواضع دون ترميزها ثابتًا.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. الكائن المتواضع ومتغيراته. <http://xunitpatterns.com/Humble%20Object.html>
- Michael Feathers، «The Humble Dialog Box»، Object Mentor، 2002.
- Michael Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004.
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017. فصل «Presenters and Humble Objects».
- Martin Fowler، «Passive View»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Gary Bernhardt، «Boundaries»، حديث في SCNA، 2012. <https://www.destroyallsoftware.com/talks/boundaries>
- Vladimir Khorikov، *Unit Testing: Principles, Practices, and Patterns*، Manning، 2020. يناقش مقاربة الكائن المتواضع لفصل منطق النطاق عن المتحكمات. <https://www.manning.com/books/unit-testing>
- ويكيبيديا، «Separation of concerns». <https://en.wikipedia.org/wiki/Separation_of_concerns>
