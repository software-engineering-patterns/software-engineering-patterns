---
title: الاختبار المتقلب
slug: الاختبار-المتقلب
category: anti-patterns
kind: anti-pattern
summary: اختبار مؤتمت ينجح أو يفشل على الكود نفسه، تبعًا للتوقيت، أو الترتيب، أو البيئة لا لصحة الكود.
aliases:
  - الاختبار المتقلب
  - الاختبار غير الحتمي
  - الاختبار المضطرب
  - الاختبار المتقطع
  - Flaky Test
  - Nondeterministic Test
  - Erratic Test
  - Intermittent Test
tags:
  - testing
  - nondeterminism
  - continuous-integration
  - concurrency
related:
  - الاختبار-الهش
  - مخروط-الآيس-كريم
  - الاختبار-المحكم-الإغلاق
  - التجهيزة-الجديدة
  - التجهيزة-المشتركة
  - الحالة-المشتركة-القابلة-للتغيير
  - بديل-الاختبار
  - الانتظار-المشغول
---
# الاختبار المتقلب

## ملخص

الاختبار المتقلب اختبار قد ينجح ويفشل كلاهما مقابل الكود نفسه بالضبط. تعتمد نتيجته على شيء لا يتحكم فيه الاختبار: كم تستغرق عملية غير متزامنة، وأي الاختبارات عملت قبله، وكم الساعة، وما تعيده خدمة بعيدة، أو كيف تتداخل الخيوط صدفةً. واختبار متقلب واحد إزعاج؛ ومجموعة مليئة بها تدمر الشيء الرئيسي الذي وُجدت الاختبارات له، وهو إشارة موثوقة بأن تغييرًا كسر شيئًا.

## أسماء أخرى

الاختبار غير الحتمي، والاختبار المتقطع. ويصنّف Gerard Meszaros العائلة الأوسع رائحةَ Erratic Test (الاختبار المضطرب) في *xUnit Test Patterns*، بأسباب مثل Interacting Tests، وResource Leakage، وResource Optimism، وUnrepeatable Test، وTest Run War، وNondeterministic Test. ويقول الناس أيضًا إن اختبارًا «يتقلب» أو «يرفرف».

لا تخلط بين المتقلب و[الاختبار الهش](../الاختبار-الهش/). الاختبار الهش يفشل في كل مرة بعد تغيير غير مترابط في الكود؛ فهو حتمي لكنه مقترن بالأشياء الخاطئة. والاختبار المتقلب يفشل بعض الوقت بلا أي تغيير.

## الأعراض

- **«فقط أعِد تشغيله».** رد الفعل المعتاد على بناء أحمر الضغط على إعادة المحاولة، وعادةً يصبح أخضر.
- **توصيفات وإعدادات إعادة المحاولة.** تهيئ المجموعة إعادات تشغيل تلقائية (`retries: 3` في Playwright، و`jest.retryTimes` في Jest، وتوصيف `@Flaky`) ولا أحد يتذكر السبب.
- **ينجح محليًا، ويفشل في CI (التكامل المستمر).** أو العكس. آلة CI أبطأ، أو لها نوى أكثر، أو تشغّل الاختبارات بالتوازي، أو تقبع في منطقة زمنية أخرى.
- **يفشل فقط في المجموعة الكاملة.** ينجح الاختبار وحده ويفشل حين يعمل بعد اختبار آخر معين، أو ينجح وحده ويفشل حين يعمل بترتيب مختلف.
- **إخفاقات حسب الوقت من اليوم.** اختبارات تنكسر قرب منتصف الليل، أو في نهاية الشهر، أو في 29 فبراير، أو في يوم تغيير التوقيت الصيفي.
- **استدعاءات `sleep` في الاختبارات.** انتظارات ثابتة مثل `await delay(500)` رفعها أحدهم إلى 2000 «لأن CI بطيء».
- **قائمة حجر صحي لا تنمو إلا صعودًا.** تُعطَّل الاختبارات «مؤقتًا» ولا تعود أبدًا.

## الأسباب

درست أول دراسة تجريبية كبيرة للمشكلة، لـLuo وHariri وEloussi وMarinov (2014)، إصلاحات الاختبارات المتقلبة عبر 51 مشروعًا مفتوح المصدر. ومن الإيداعات التي استطاعوا تصنيفها، كانت 45% مشكلات **انتظار غير متزامن**، و20% مشكلات **تزامن**، و12% **اعتماد على ترتيب الاختبارات**. وجاء الباقي من تسريبات الموارد، والشبكة، والوقت، والإدخال والإخراج، والعشوائية، وحساب الفاصلة العائمة، والمجموعات غير المرتبة. ويجمّع «Eradicating Non-Determinism in Tests» لـFowler الأسباب بشكل مشابه:

- **السلوك غير المتزامن.** يبدأ الاختبار عملًا ينتهي لاحقًا (معالج رسائل، أو تأخير ارتداد، أو مهمة خلفية) ثم يفحص النتيجة بعد نوم ثابت. وعلى آلة سريعة يكون النوم طويلًا بما يكفي؛ وعلى مشغّل CI مشغول لا يكون. والاستطلاع بتأخير ثابت شكل على جانب الاختبار من [الانتظار المشغول](../الانتظار-المشغول/).
- **غياب العزل.** تتشارك الاختبارات قاعدة بيانات، أو ملفًا، أو منفذًا، أو ذاكرة مؤقتة، أو متغيرًا على مستوى الوحدة. ويترك اختبار بيانات خلفه تغيّر نتيجة آخر. ويسمي Meszaros هذا مشكلة [التجهيزة المشتركة](../التجهيزة-المشتركة/)؛ وفي الكود هي عادةً [الحالة المشتركة القابلة للتغيير](../الحالة-المشتركة-القابلة-للتغيير/).
- **التزامن في النظام قيد الاختبار.** تظهر [حالة تسابق](https://en.wikipedia.org/wiki/Race_condition) حقيقية في كود الإنتاج أحيانًا فقط. وهنا التقلب هو الاختبار يؤدي عمله بشكل سيئ لكن بصدق.
- **الوقت.** استدعاءات ساعة النظام، والمناطق الزمنية، وحالات التقويم الحدية.
- **الخدمات البعيدة.** الاختبارات التي تستدعي بيئة اختبار مدفوعات حقيقية، أو خدمة تجهيز مشتركة، أو الإنترنت العام ترث كل انقطاع وتباطؤ لتلك الأنظمة.
- **ترتيب غير محدد.** تأكيدات تفترض ترتيبًا لم يعِد به الكود أبدًا، مثلًا صفوف من استعلام SQL بلا `ORDER BY`، أو نتائج مجمّعة من مهام متوازية.
- **العشوائية.** بيانات اختبار عشوائية بلا بذرة ثابتة، فتطلق قيمة نادرة إخفاقًا مرة في الشهر.
- **تسريبات الموارد.** اتصالات أو مؤقتات غير مغلقة تستنزف في النهاية مجمّعًا، فتفشل الاختبارات اللاحقة.

ووجد Luo وزملاؤه أيضًا أن معظم الاختبارات المتقلبة (78%) كانت متقلبة منذ لحظة كتابتها، ما يشير إلى أن الإصلاح يبدأ في طريقة كتابة الاختبارات، لا فقط في طريقة إصلاح القديمة.

## العواقب

- **إشارة ضائعة.** أفاد John Micco في مدونة الاختبار في Google عام 2016 بأن نحو 1.5% من كل تشغيلات الاختبارات في Google أعطت نتيجة متقلبة، وأن قرابة 16% من الاختبارات كان فيها مستوى من التقلب، وأن نحو 84% من تحولات النجاح إلى الفشل الملاحظة في الاختبار بعد الإرسال تضمنت اختبارًا متقلبًا. وحين يكون معظم الأحمر ضجيجًا، يتعلم الناس تجاهل الأحمر.
- **أخطاء حقيقية مخفية.** إن كان السبب الجذري تسابقًا في كود الإنتاج، فتجاهل الاختبار يعني تجاهل خطأ إنتاج. ويطرح Jeff Listfield هذه النقطة في «Where do our flaky tests come from?» (2017).
- **وقت مهدر.** يصحح المهندسون إخفاقات لا علاقة لها بتغييرهم، وتصرف خطوط الأنابيب الحوسبة على إعادات التشغيل.
- **تسليم أبطأ.** تصطف عمليات الدمج خلف إعادات المحاولة، وتضيف الفرق خطوات موافقة يدوية لأنها لم تعد تثق بالأتمتة.
- **تآكل التغطية.** تأخذ الاختبارات المحجورة والمحذوفة تغطيتها معها، كثيرًا لأخطر أجزاء النظام وأكثرها تزامنًا.

## مثال

تجدول خدمة تذكيرات بريدًا إلكترونيًا قبل 24 ساعة من موعد. وكُتبت الاختبارات أدناه بسرعة وتنجح معظم الوقت.

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }

export const scheduled: Appointment[] = []; // module-level store

export class ReminderService {
  constructor(private readonly mailer: Mailer) {}

  book(appt: Appointment): void {
    scheduled.push(appt);
    // Fire-and-forget: the caller cannot wait for this.
    void this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = Date.now() + 24 * 60 * 60 * 1000;
    return scheduled.filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ReminderService, scheduled, type Mailer } from "./reminders.js";

const sent: string[] = [];
const slowMailer: Mailer = {
  async send(to) {
    await new Promise((r) => setTimeout(r, Math.random() * 80)); // simulated SMTP latency
    sent.push(to);
  },
};

test("booking sends a confirmation", async () => {
  new ReminderService(slowMailer).book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-01-01T09:00:00Z") });
  await new Promise((r) => setTimeout(r, 50)); // usually long enough
  assert.deepEqual(sent, ["ana@example.test"]);
});

test("appointment tomorrow morning is due", () => {
  const tomorrow9am = new Date();
  tomorrow9am.setDate(tomorrow9am.getDate() + 1);
  tomorrow9am.setHours(9, 0, 0, 0);
  const svc = new ReminderService(slowMailer);
  svc.book({ id: "b2", patientEmail: "ben@example.test", startsAt: tomorrow9am });
  assert.equal(svc.due().length, 1);
});
```

عُدّ الطرق التي قد يتقلب بها هذا:

1. ينتظر الاختبار الأول 50 ميلي ثانية لإرسال يستغرق حتى 80 ميلي ثانية. وينجح نحو 60% من الوقت، أكثر على حاسوب محمول سريع حيث يكتبه الناس، وأقل على CI.
2. يكون الاختبار الثاني مستحقًا فقط إن كانت الساعة 9:00 غدًا ضمن 24 ساعة من الآن، وهو ما يصح بعد 9:00 اليوم ويفشل قبلها. فينجح بعد الظهر ويفشل في تشغيل CI صباحي، وفي منطقة زمنية مختلفة يتحرك الحد.
3. `scheduled` مشتركة بين كل الاختبارات في العملية. شغّل الاختبار الأول قبل الثاني فترى `due()` الموعدين؛ وموعد 2030 ليس مستحقًا، فيبقى العدد 1 صدفةً، حتى يضيف أحدهم اختبارًا ثالثًا يحجز موعدًا قريبًا.
4. يصل `send` المتأخر من الاختبار الثاني إلى `sent` بينما اختبار آخر يؤكد عليها.

## الحل بعد إعادة الهيكلة

العلاج جعل كل مصدر لعدم الحتمية مدخلًا صريحًا يتحكم فيه الاختبار. وتتفق نصيحة Fowler وبيانات إصلاحات Luo وزملائه: انتظر شرطًا لا مدة، واحقن الوقت، واعزل الحالة، واستبدل بالخدمات البعيدة [بديل الاختبار](../بديل-الاختبار/).

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }
export interface Clock { now(): Date }
export interface AppointmentStore { add(a: Appointment): void; all(): readonly Appointment[] }

export class InMemoryAppointmentStore implements AppointmentStore {
  readonly #items: Appointment[] = [];
  add(a: Appointment): void { this.#items.push(a); }
  all(): readonly Appointment[] { return [...this.#items]; }
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class ReminderService {
  constructor(
    private readonly mailer: Mailer,
    private readonly store: AppointmentStore,
    private readonly clock: Clock,
  ) {}

  // Returns the promise so callers (and tests) can await completion.
  async book(appt: Appointment): Promise<void> {
    this.store.add(appt);
    await this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = this.clock.now().getTime() + DAY_MS;
    return this.store.all().filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryAppointmentStore, ReminderService, type Clock, type Mailer } from "./reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: string[] = [];
  async send(to: string): Promise<void> { this.sent.push(to); }
}

const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Fresh fixture: every test builds its own world.
function setup(nowIso = "2030-03-10T12:00:00Z") {
  const mailer = new RecordingMailer();
  const service = new ReminderService(mailer, new InMemoryAppointmentStore(), fixedClock(nowIso));
  return { mailer, service };
}

test("booking sends a confirmation", async () => {
  const { mailer, service } = setup();
  await service.book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-03-12T09:00:00Z") });
  assert.deepEqual(mailer.sent, ["ana@example.test"]);
});

test("appointment within 24 hours is due, one just outside is not", async () => {
  const { service } = setup("2030-03-10T12:00:00Z");
  await service.book({ id: "in", patientEmail: "b@example.test", startsAt: new Date("2030-03-11T12:00:00Z") });
  await service.book({ id: "out", patientEmail: "c@example.test", startsAt: new Date("2030-03-11T12:00:00.001Z") });
  assert.deepEqual(service.due().map((a) => a.id), ["in"]);
});
```

يملك كل اختبار الآن مخزنه، ومرسل بريده، وساعته ([التجهيزة الجديدة](../التجهيزة-الجديدة/)). ولا توجد استدعاءات نوم: تعيد `book` وعدًا، فينتظر الاختبار الاكتمال الحقيقي. ويُختبر حد الوقت بالضبط، حتى الميلي ثانية، والنتيجة نفسها في طوكيو الساعة 3 صباحًا وفي شيكاغو ظهرًا. وتحسّن كود الإنتاج أيضًا: يستطيع المستدعون الآن معالجة رسالة تأكيد فاشلة بدلًا من فقدانها في وعد أطلق وانسَ.

حين لا تستطيع حقًا انتظار الاكتمال (نظام خارجي يعالج رسالة لاحقًا، أو متصفح يعرض بلا تزامن)، استطلع الشرط بمهلة إجمالية سخية وفاصل قصير، بدلًا من النوم وقتًا ثابتًا. وتبني أدوات المتصفح مثل Playwright هذا في تأكيدات انتظار تلقائية؛ وللمؤقتات في كودك، تتيح لك المؤقتات المزيفة (كما في محاكيات المؤقتات في Jest أو مؤقتات `node:test` المحاكاة) تقديم الوقت بحتمية.

لمجموعة متقلبة قائمة:

1. **قِس.** سجّل النجاح والفشل لكل اختبار لكل إيداع. والاختبار الذي نجح وفشل كلاهما على الإيداع نفسه متقلب بالتعريف.
2. **احجر بمالك وموعد نهائي.** انقله خارج المسار الحاجب للدمج حتى يكف عن تآكل الثقة، لكن تتبّعه كخطأ. والحجر بلا متابعة حذف بخطوات إضافية.
3. **أعِد الإنتاج.** شغّله مئات المرات، بترتيب عشوائي، وبالتوازي، وتحت ضغط وحدة المعالجة، مع ضبط الساعة على حالات حدية. ويمكن جعل معظم الاختبارات المتقلبة تفشل عند الطلب.
4. **أصلح السبب، لا العرض.** رفع مهلة أو إضافة إعادة محاولة يخفي المشكلة. وإن كان السبب تسابقًا في كود الإنتاج، فقد وجدت خطأً حقيقيًا.
5. **امنع.** اجعل ترتيب الاختبارات عشوائيًا في CI، وشغّل الاختبارات الجديدة عدة مرات قبل الدمج، وافحص كود الاختبار آليًا بحثًا عن استدعاءات النوم والساعة المباشرة.

## متى تستخدمه

لا تريد أبدًا اختبارًا متقلبًا، لكن تحمّل بعض التقلب قد يكون مقايضة مقصودة:

- **الاختبارات عالية المستوى مقابل أنظمة خارجية حقيقية.** [اختبار الدخان](../اختبار-الدخان/) الليلي مقابل بيئة اختبار شريك سيفشل أحيانًا لأن البيئة معطلة. وهذا مقبول إن كان خارج المسار الحاجب للدمج وصُنّفت الإخفاقات مشكلات بيئة.
- **اختبارات مصممة لإيجاد أخطاء التزامن.** اختبارات الإجهاد والمجدولات العشوائية غير حتمية عن قصد. وتنتمي إلى مجموعة منفصلة، ببذرة ثابتة تُسجَّل في كل تشغيل حتى يمكن إعادة الإخفاقات.
- **الاختبار القائم على الخصائص والتشويش ببذور عشوائية.** يستكشف [الاختبار القائم على الخصائص](../الاختبار-القائم-على-الخصائص/) مدخلات جديدة في كل تشغيل؛ وحين يجد إخفاقًا، تبلّغ الأداة عن البذرة وحالة مقلّصة. وهذه عدم حتمية مفيدة، ما دامت الإخفاقات المكتشفة تُصلح دائمًا.
- **حجر قصير المدى بينما الإصلاح جارٍ.** إعادة المحاولة التلقائية مع التتبع قد تُبقي خط الأنابيب يتحرك بضعة أيام بينما يملك أحدهم السبب الجذري.

## متى لا تستخدمه

- **في المجموعة الحاجبة للدمج.** يجب أن يكون كل اختبار يحرس دمجًا حتميًا، وإلا كانت البوابة بلا معنى.
- **حين تصبح إعادات المحاولة دائمة.** سياسة إعادة محاولة بلا تذكرة ولا مالك تخفي أخطاء حقيقية وتحرق الحوسبة.
- **حين ينام اختبار وقتًا ثابتًا.** استبدل بالنوم وعدًا منتظرًا، أو حدثًا، أو استطلاعًا محدودًا على الشرط.
- **حين تتشارك الاختبارات حالة قابلة للتغيير.** أعطِ كل اختبار بياناته، ومنافذه، ومجلداته، ومخازنه في الذاكرة الخاصة.
- **حين يقرأ الكود الساعة، أو العشوائية، أو البيئة مباشرة.** احقنها حتى تستطيع الاختبارات تثبيتها.

## أنماط ذات صلة

- [الاختبار الهش](../الاختبار-الهش/): يفشل حتميًا بعد تغييرات غير مترابطة؛ والاختبارات المتقلبة تفشل عشوائيًا بلا تغييرات.
- [مخروط الآيس كريم](../مخروط-الآيس-كريم/): المجموعات الثقيلة في القمة المليئة باختبارات المتصفح ومن الطرف إلى الطرف أكبر مصدر للتقلب.
- [الاختبار المحكم الإغلاق](../الاختبار-المحكم-الإغلاق/): الاختبارات التي لا تعتمد على شيء خارجها تزيل معظم التقلب البيئي.
- [التجهيزة الجديدة](../التجهيزة-الجديدة/): بناء حالة جديدة لكل اختبار يزيل الاعتماد على الترتيب.
- [التجهيزة المشتركة](../التجهيزة-المشتركة/): مشاركة الإعداد عبر الاختبارات الطريق المعتاد إلى الاختبارات المتفاعلة.
- [الحالة المشتركة القابلة للتغيير](../الحالة-المشتركة-القابلة-للتغيير/): النمط المضاد في كود الإنتاج خلف كثير من تقلبات التزامن، وفي كود الاختبار خلف الاعتماد على الترتيب.
- [بديل الاختبار](../بديل-الاختبار/): يستبدل المتعاونين البطيئين، أو البعيدين، أو غير الحتميين مثل الساعات ومرسلي البريد.
- [الانتظار المشغول](../الانتظار-المشغول/): حلقات النوم والفحص في الاختبارات تتشارك هدره وهشاشته.

## المراجع وقراءات إضافية

- Qingzhou Luo وFarah Hariri وLamyaa Eloussi وDarko Marinov، «An Empirical Analysis of Flaky Tests»، *Proceedings of the 22nd ACM SIGSOFT International Symposium on Foundations of Software Engineering (FSE)*، 2014. <https://doi.org/10.1145/2635868.2635920>
- John Micco، «Flaky Tests at Google and How We Mitigate Them»، Google Testing Blog، 2016. <https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Jeff Listfield، «Where do our flaky tests come from?»، Google Testing Blog، 2017. <https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html>
- Martin Fowler، «Eradicating Non-Determinism in Tests»، martinfowler.com، 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. رائحة Erratic Test وأسبابها. <http://xunitpatterns.com/Erratic%20Test.html>
- Owain Parry وGregory M. Kapfhammer وMichael Hilton وPhil McMinn، «A Survey of Flaky Tests»، *ACM Transactions on Software Engineering and Methodology*، 2021. <https://doi.org/10.1145/3476105>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google: Lessons Learned from Programming Over Time*، O'Reilly، 2020. يغطي الاختبارات المحكمة الإغلاق، وأحجام الاختبارات، والتقلب. <https://abseil.io/resources/swe-book>
- توثيق Playwright، «Auto-waiting». <https://playwright.dev/docs/actionability>
- توثيق Jest، «Timer Mocks». <https://jestjs.io/docs/timer-mocks>
- Wikipedia، «Flaky test». <https://en.wikipedia.org/wiki/Flaky_test>
