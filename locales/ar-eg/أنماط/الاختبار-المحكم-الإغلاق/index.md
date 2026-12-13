---
title: الاختبار المحكم الإغلاق
slug: الاختبار-المحكم-الإغلاق
category: testing
kind: pattern
summary: اجعل كل اختبار يحمل كل ما يعتمد عليه، حتى يعطي النتيجة نفسها على أي جهاز، في أي وقت، وبأي ترتيب.
aliases:
  - الاختبار المحكم الإغلاق
  - الاختبار المحكم
  - الاختبار المكتفي ذاتيًا
  - Hermetic Test
  - Hermetic Testing
  - Self-Contained Test
tags:
  - determinism
  - isolation
  - reliability
  - continuous-integration
related:
  - الاختبار-المتقلب
  - بديل-الاختبار
  - الكائن-المزيّف
  - التجهيزة-الجديدة
  - محاكاة-الخدمات
  - هرم-الاختبار
  - حقن-التبعيات
  - التجهيزة-المشتركة
---
# الاختبار المحكم الإغلاق

## ملخص

الاختبار المحكم معزول عن كل ما لا يعدّه صراحة: قواعد البيانات المشتركة، وخدمات الأطراف الثالثة الحية، وساعة الحائط، والمنطقة الزمنية للجهاز، ومنافذ الشبكة، والملفات المتروكة من تشغيلات سابقة، والاختبارات الأخرى. كل ما يحتاجه، ينشئه، ويتحكم فيه، ويهدمه بنفسه. والنتيجة اختبار ينجح أو يفشل بسبب الكود، لا بسبب الطقس.

## أسماء أخرى

الاختبار المحكم (Hermetic testing)؛ والاختبار المكتفي ذاتيًا (self-contained test). وتطبقه Google، التي نشرت المصطلح، على كل مقياس، من اختبار وحدة منفرد إلى مكدس «خوادم محكمة» يبدأ على جهاز واحد لاختبار كبير.

## الغرض

جعل نتائج الاختبار تعتمد فقط على الكود والاختبار نفسه، حتى يستحق كل فشل التحقيق ويمكن الوثوق بكل نجاح.

## المشكلة

لفريق فوترة مهمة ترسل بريدًا إلى العملاء في اليوم السابق لاستحقاق فاتورة. يعمل اختبار تكاملها على قاعدة بيانات التجهيز المشتركة، ويستدعي خدمة تفضيلات العملاء الحقيقية في بيئة التجهيز، ويقرأ الوقت الحالي بـ`new Date()`، ويكتب ملف تدقيق إلى `/tmp/reminders.csv`، ويبدأ خادم HTTP بديلًا على المنفذ 8080.

على حاسوب مطور في نيويورك ينجح الاختبار عادةً. وفي [التكامل المستمر](https://en.wikipedia.org/wiki/Continuous_integration) (CI)، الذي يعمل بتوقيت UTC، يفشل كل مساء بعد السابعة بالتوقيت المحلي، لأن «الغد» قد بدأ أصلًا بتوقيت UTC. ويفشل كلما أعاد فريق آخر تحميل بيانات التجهيز، وكلما كانت خدمة التفضيلات قيد النشر، وكلما هبطت مهمتا CI على الجهاز نفسه وتنازعتا على المنفذ 8080. وأحيانًا يفشل لأن ملف تدقيق الأمس لا يزال في `/tmp` ويقرأ التأكيد أسطرًا قديمة. ويبدو كل فشل كسابقه: بناء أحمر، وإعادة تشغيل، وبناء أخضر.

بعد شهر تعلّم الفريق تجاهل الاختبار، وهذا أسوأ من عدم وجود اختبار، لأنه في اليوم الوحيد الذي يفشل فيه لسبب حقيقي لن ينظر أحد. هذا النمط المضاد [الاختبار المتقلب](../الاختبار-المتقلب/)، والاعتماديات غير المحكمة أشيع أسبابه.

## السياق والقوى المؤثرة

- **الحالة المشتركة مريحة.** لقاعدة بيانات التجهيز بيانات أصلًا، والخدمة الحية تعمل أصلًا. وبناء بدائل متحكم فيها يتطلب جهدًا.
- **الوقت، والعشوائية، والبيئة مدخلات مخفية.** الكود الذي يستدعي `Date.now()`، أو `Math.random()`، أو يقرأ `process.env` يأخذ مدخلات لا يراها الاختبار.
- **يضاعف التوازي التداخل.** تتصادم الاختبارات التي تتشارك المنافذ، أو الملفات، أو الصفوف بمجرد تشغيلها بالتزامن.
- **الأمانة للواقع مهمة.** قد يخفي استبدال قاعدة بيانات حقيقية بخريطة في الذاكرة عللًا في SQL؛ واستبدالها بقاعدة بيانات حقيقية في حاوية يكلّف ثوانيَ.
- **يعيد المطورون تشغيل البناءات الحمراء.** حين تُعرف مجموعة بأنها متقلبة، تُعاد تشغيل الإخفاقات الحقيقية حتى تخضر وتُشحن.
- **تجعل الحتمية الإخفاقات رخيصة.** يمكن تصحيح اختبار يفشل بالطريقة نفسها كل مرة على حاسوب محمول؛ أما الذي يفشل مرة في خمسين فلا يمكن عادةً.

## الحل

عامل كل مدخل لاختبار شيئًا يجب على الاختبار أن يصرّح به ويتحكم فيه. يقولها *Software Engineering at Google* بوضوح: «ينبغي أن تسعى كل الاختبارات لأن تكون محكمة: ينبغي أن يحتوي الاختبار كل المعلومات اللازمة لإعداد بيئته، وتنفيذها، وهدمها».

عمليًا، يعني ذلك التحكم في خمسة أنواع من الاعتماديات:

- **الوقت والمنطقة الزمنية.** احقن ساعة ومرر المنطقة الزمنية صراحة. ولا تدع الكود قيد الاختبار يقرأ ساعة النظام مباشرة أبدًا.
- **العشوائية والمعرّفات.** احقن مولّدًا ببذرة أو مصنع معرّفات، حتى تُعرف القيم المولّدة مقدمًا.
- **مخازن البيانات.** أعطِ كل اختبار بياناته الخاصة: [الكائن المزيّف](../الكائن-المزيّف/) في الذاكرة، أو مخططًا جديدًا، أو قاعدة بيانات في حاوية مؤقتة. ولا تعتمد أبدًا على بيانات حمّلها شخص آخر. وهذه [التجهيزة الجديدة](../التجهيزة-الجديدة/) مطبقة على البنية التحتية.
- **خدمات الشبكة.** استبدل خدمات الأطراف الثالثة والخدمات الشقيقة بـ[بديل الاختبار](../بديل-الاختبار/)، أو خادم بديل محلي، أو [محاكاة الخدمات](../محاكاة-الخدمات/) تعمل داخل بيئة الاختبار الخاصة. واربط بمنفذ عابر يختاره نظام التشغيل.
- **حالة نظام الملفات والعملية.** اكتب إلى مجلد مؤقت جديد، واضبط متغيرات البيئة صراحة، واستعد أي متغير عام تلمسه.

المشاركون:

- **الاختبار**: يصرّح بكل مدخل وينشئ بيئته الخاصة.
- **النظام قيد الاختبار**: يستقبل اعتمادياته عبر المُنشئات أو المعاملات (انظر [حقن التبعيات](../حقن-التبعيات/)) بدلًا من مد اليد إلى المتغيرات العامة.
- **البدائل المتحكم فيها**: ساعات ثابتة، ومولّدات ببذور، ومزيفات، وبدائل محلية، وحاويات.
- **الهدم**: يحرر المنافذ، ويحذف الملفات المؤقتة، ويوقف الحاويات، حتى حين يفشل الاختبار.

## البنية

```mermaid
flowchart LR
    subgraph Sealed[Test environment, created and destroyed per test]
        Test[Test] --> SUT[System under test]
        SUT --> Clock[Fixed clock]
        SUT --> Store[Fake or containerized store]
        SUT --> Stub[Local stub on ephemeral port]
        SUT --> Tmp[Fresh temp directory]
    end
    SUT -. no access .-> Shared[(Shared staging database)]
    SUT -. no access .-> Live[Live third-party APIs]
    SUT -. no access .-> Wall[System clock and time zone]
```

كل ما داخل الصندوق ينشئه الاختبار ويموت معه. والخطوط المنقطة هي الاعتماديات التي يرفض الاختبار المحكم امتلاكها. ولا شيء خارج الصندوق يستطيع تغيير النتيجة، فينتج الكود نفسه النتيجة نفسها على حاسوب محمول، وفي CI، وحين يعمل بالتوازي مع ألف اختبار آخر.

## مثال

يبدأ الإصلاح في كود الإنتاج. تستقبل مهمة التذكير ساعتها، ومنطقتها الزمنية، ووصولها إلى البيانات، ومرسلها البريدي، ورابط الخدمة، ومجلد المخرجات معاملات بدلًا من إيجادها بنفسها.

```typescript
// src/reminders.ts
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Clock { now(): Date }

export interface Invoice {
  id: string;
  customerId: string;
  email: string;
  amountCents: number;
  dueDate: string; // YYYY-MM-DD in the business time zone
}

export interface InvoiceRepository {
  findUnpaidDueOn(date: string): Promise<Invoice[]>;
}

export interface Mailer {
  send(message: { to: string; subject: string; body: string }): Promise<void>;
}

export interface ReminderDeps {
  clock: Clock;
  timeZone: string;
  invoices: InvoiceRepository;
  mailer: Mailer;
  preferencesBaseUrl: string;
  auditDir: string;
}

function localDate(instant: Date, timeZone: string): string {
  // The en-CA locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(instant);
}

function nextDay(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

export async function sendDueTomorrowReminders(deps: ReminderDeps): Promise<string[]> {
  const tomorrow = nextDay(localDate(deps.clock.now(), deps.timeZone));
  const sent: string[] = [];

  for (const invoice of await deps.invoices.findUnpaidDueOn(tomorrow)) {
    const url = new URL(`/customers/${invoice.customerId}/preferences`, deps.preferencesBaseUrl);
    const response = await fetch(url, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`preferences lookup failed: HTTP ${response.status}`);
    const preferences = (await response.json()) as { emailReminders: boolean };
    if (!preferences.emailReminders) continue;

    await deps.mailer.send({
      to: invoice.email,
      subject: `Invoice ${invoice.id} is due tomorrow`,
      body: `Amount due: $${(invoice.amountCents / 100).toFixed(2)}`,
    });
    sent.push(invoice.id);
  }

  await writeFile(join(deps.auditDir, `reminders-${tomorrow}.csv`), sent.map((id) => `${id}\n`).join(""));
  return sent;
}
```

ثم يبني الاختبار بيئة معزولة: لحظة ثابتة مختارة لتقع بالضبط على حد التاريخ في UTC، ومنطقة زمنية صريحة، ومستودع في الذاكرة، ومرسل بريد مسجّل، وبديل تفضيلات محلي على منفذ يختاره نظام التشغيل، ومجلد مؤقت خاص. ويُسجَّل التنظيف بـ`t.after`، فيعمل حتى حين يفشل تأكيد.

```typescript
// test/reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sendDueTomorrowReminders, type Invoice, type Mailer } from "../src/reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: { to: string; subject: string; body: string }[] = [];
  async send(message: { to: string; subject: string; body: string }) {
    this.sent.push(message);
  }
}

async function startPreferencesStub(optedOut: ReadonlySet<string>) {
  const server = createServer((request, response) => {
    const match = request.url?.match(/^\/customers\/([^/]+)\/preferences$/);
    if (!match) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ emailReminders: !optedOut.has(match[1]!) }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const invoice = (id: string, customerId: string, dueDate: string): Invoice => ({
  id, customerId, dueDate, email: `${customerId}@example.com`, amountCents: 12_500,
});

test("reminds opted-in customers whose invoices are due tomorrow in the business time zone", async (t) => {
  const invoices = [
    invoice("INV-1001", "cus-ana", "2026-03-31"),
    invoice("INV-1002", "cus-ben", "2026-03-31"), // opted out of reminders
    invoice("INV-1003", "cus-cara", "2026-04-01"), // due the day after tomorrow
  ];
  const mailer = new RecordingMailer();
  const preferences = await startPreferencesStub(new Set(["cus-ben"]));
  const auditDir = await mkdtemp(join(tmpdir(), "reminders-"));
  t.after(async () => {
    await preferences.close();
    await rm(auditDir, { recursive: true, force: true });
  });

  const sent = await sendDueTomorrowReminders({
    // 23:30 UTC is still 19:30 on March 30 in New York, so "tomorrow" is March 31.
    clock: { now: () => new Date("2026-03-30T23:30:00Z") },
    timeZone: "America/New_York",
    invoices: { findUnpaidDueOn: async (date) => invoices.filter((i) => i.dueDate === date) },
    mailer,
    preferencesBaseUrl: preferences.baseUrl,
    auditDir,
  });

  assert.deepEqual(sent, ["INV-1001"]);
  assert.deepEqual(mailer.sent, [{
    to: "cus-ana@example.com",
    subject: "Invoice INV-1001 is due tomorrow",
    body: "Amount due: $125.00",
  }]);
  assert.equal(await readFile(join(auditDir, "reminders-2026-03-31.csv"), "utf8"), "INV-1001\n");
});
```

يعطي هذا الاختبار الإجابة نفسها على أي جهاز، وفي أي منطقة زمنية، وفي أي ساعة، مع أي عدد من النسخ العاملة بالتوازي. وتحوّل اللحظة المختارة أيضًا الفشل المتقطع القديم إلى فحص حتمي: نسخة من المهمة تستخدم تواريخ UTC ستحسب الأول من أبريل وتفشل كل مرة، لا في المساء فقط.

المستودع هنا مزيف في الذاكرة، وهذا صحيح لاختبار سريع لمنطق المهمة. ويستحق SQL وراء `findUnpaidDueOn` الحقيقي اختبار تكامل محكمًا خاصًا به مقابل قاعدة بيانات تبدأ في حاوية لذلك التشغيل، ما يحافظ على الأمانة للواقع دون التخلي عن العزل.

## متى تستخدمه

- كل اختبار مؤتمت في مجموعة تعمل في التكامل المستمر، توقعًا افتراضيًا.
- الاختبارات التي تلمس الوقت، أو التواريخ، أو المناطق الزمنية، أو العشوائية، أو المعرّفات المولّدة.
- اختبارات التكامل التي تحتاج قاعدة بيانات، أو وسيط رسائل، أو اعتمادية HTTP؛ أعطِ كل تشغيل نسخته الخاصة.
- المجموعات التي تريد تشغيلها بالتوازي أو تجزئتها عبر الأجهزة.
- أي اختبار «أُصلح» يومًا بإعادة تشغيله.

## متى لا تستخدمه

- فحوص ما بعد النشر التي مغزاها كله تمرين البيئة الحقيقية، مثل [اختبار الدخان](../اختبار-الدخان/) أو المراقبة الاصطناعية. أبقِها قليلة، وأبقِها خارج بوابة الدمج.
- الاختبار الاستكشافي أو اليدوي مقابل بيئة تجهيز مشتركة، حيث الواقعية هي الهدف.
- التحقق من العقود مقابل النشر الحقيقي لمزود، حين تريد عمدًا معرفة هل لا تزال نسخة اليوم من واجهة برمجية لشريك تطابق توقعاتك؛ شغّله على جدول، لا مع كل إيداع.
- حين تتجاوز كلفة العزل الكامل المخاطرة بكثير، مثل تشغيل اعتمادية ثقيلة لفحص يغطيه مزيف مختبر جيدًا بشكل كافٍ. الإحكام هدف يُقارب، ويقترح [هرم الاختبار](../هرم-الاختبار/) أين تُنفق الأمانة للواقع.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| حتمي: تتكرر الإخفاقات على أي جهاز | إعداد اعتماديات متحكم فيها يتطلب جهدًا وكودًا |
| آمن للتشغيل بالتوازي وبأي ترتيب | قد تنجرف المزيفات والبدائل عن الخدمات الحقيقية التي تحاكيها |
| تشير الإخفاقات إلى تغييرات الكود، لا إلى ضجيج البيئة | تضيف الحاويات وقواعد البيانات لكل اختبار ثوانيَ من البدء |
| لا اعتماد على بيئات مشتركة يستطيع الآخرون كسرها | قد يفوّت مشكلات تكامل لا تظهر إلا مع بنية تحتية حقيقية |
| يفرض اعتماديات صريحة، ما يحسّن التصميم | يتطلب أن يقبل كود الإنتاج ساعات، وروابط، ومسارات محقونة |

التوتر المحوري بين العزل والأمانة للواقع. كلما عزلت أكثر من العالم الحقيقي، صار الاختبار أكثر حتمية وأثبت أقل عن العالم الحقيقي. والحل أن تكون محكمًا وواقعيًا في أماكن مختلفة: استخدم محرك قاعدة البيانات الحقيقي، لكن نسختك الخاصة منه؛ واستخدم مكدس HTTP حقيقيًا، لكن خادمك البديل الخاص؛ واستخدم قواعد المناطق الزمنية الحقيقية، لكن لحظة ثابتة. وادعم ذلك باختبارات عقود موجهة بالمستهلك وعدد صغير من الفحوص غير المحكمة عمدًا بعد النشر.

## ملاحظات التنفيذ

- **احظر المدخلات المخفية في مراجعة الكود.** استدعاءات `new Date()`، و`Date.now()`، و`Math.random()`، و`process.env` في عمق منطق الأعمال علل إحكام تنتظر الحدوث.
- **استخدم المؤقتات المزيفة بحذر.** يستطيع Jest وVitest استبدال الساعة والمؤقتات العامة؛ يساعد هذا مع الكود الموروث، لكن الساعة المحقونة أكثر صراحة وتنجو من إعادة الهيكلة.
- **ثبّت المنطقة الزمنية في CI على أي حال** (مثل `TZ=UTC`) احتياطًا، مع جعل الكود يمرر المنطقة صراحة.
- **اربط بالمنفذ 0** واقرأ المنفذ المخصص؛ ولا ترمّز المنافذ ثابتة في الاختبارات أبدًا.
- **أنشئ، لا تنظّف.** فضّل مجلدًا مؤقتًا أو مخططًا جديدًا لكل اختبار على تنظيف مشترك، الذي يسرّب الحالة حين يفشل التنظيف. قارن [التجهيزة الجديدة](../التجهيزة-الجديدة/) و[التجهيزة المشتركة](../التجهيزة-المشتركة/).
- **احجب الشبكة في اختبارات الوحدات.** تشغّل بعض الفرق الاختبارات في صندوق رمل أو حاوية بلا وصول شبكة صادر، فيفشل الاستدعاء الحي العرضي بصخب بدلًا من التقطع.
- **اكتشف الاعتماد على الترتيب.** شغّل المجموعة بترتيب عشوائي وبالتوازي بانتظام؛ والإخفاقات التي لا تظهر إلا حينها تكشف حالة متسربة.
- **اعرف الأقارب.** تطبق البناءات المحكمة، كما في Bazel، الفكرة نفسها على الترجمة: يصرّح البناء بكل المدخلات ويحصل على المخرج نفسه في كل مكان.

## استخدامات معروفة

- تطلب إرشادات Google في *Software Engineering at Google* من كل الاختبارات السعي إلى الإحكام، ولم تقبل منصة الاختبار المستمر لديها تاريخيًا إلا الاختبارات المحكمة.
- تشغّل مقاربة «الخوادم المحكمة» لدى Google مكدس خادم كاملًا على جهاز واحد بخلفيات مزيفة لاختبارات الطرف إلى الطرف.
- يفرض Bazel البناءات المحكمة وتنفيذ الاختبارات في صندوق رمل.
- توفر Testcontainers قواعد بيانات، ووسطاء، وخدمات أخرى مؤقتة لكل تشغيل اختبار للغات كثيرة، منها Node.js.
- تقدم Jest وVitest وSinon مؤقتات وساعات مزيفة للتحكم في الوقت في اختبارات JavaScript.

## أنماط ذات صلة

- [الاختبار المتقلب](../الاختبار-المتقلب/): النمط المضاد الذي تمنعه الاختبارات المحكمة.
- [بديل الاختبار](../بديل-الاختبار/): الأداة العامة لاستبدال اعتمادية؛ والإحكام الهدف الذي كثيرًا ما يستدعي واحدًا.
- [الكائن المزيّف](../الكائن-المزيّف/): تنفيذ عامل خفيف، مثل المستودع في الذاكرة في المثال.
- [التجهيزة الجديدة](../التجهيزة-الجديدة/): عزل بيانات الاختبار داخل اختبار؛ ويمد الإحكام الفكرة إلى الوقت، والشبكة، والبيئة.
- [التجهيزة المشتركة](../التجهيزة-المشتركة/): الخيار المعاكس، مقايضة العزل بسرعة الإعداد.
- [محاكاة الخدمات](../محاكاة-الخدمات/): اعتماديات شبكة محاكاة؛ محكمة حين تشغّل كل بيئة اختبار نسختها الخاصة، لا حين تتشاركها الفرق.
- [حقن التبعيات](../حقن-التبعيات/): تقنية التصميم التي تجعل الساعات، والمخازن، والخدمات قابلة للاستبدال.
- [هرم الاختبار](../هرم-الاختبار/): تبقي الاختبارات المحكمة في كل طبقة الهرم كاملًا جديرًا بالثقة.

## المراجع وقراءات إضافية

- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly، 2020، الفصل 11، «Testing Overview»، بقلم Adam Bender. <https://abseil.io/resources/swe-book/html/ch11.html>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly، 2020، الفصل 14، «Larger Testing»، بقلم Joseph Graves. <https://abseil.io/resources/swe-book/html/ch14.html>
- Chaitali Narla وDiego Salas، «Hermetic Servers»، Google Testing Blog، 2012. <https://testing.googleblog.com/2012/10/hermetic-servers.html>
- Simon Stewart، «Test Sizes»، Google Testing Blog، 2010. <https://testing.googleblog.com/2010/12/test-sizes.html>
- Martin Fowler، «Eradicating Non-Determinism in Tests»، martinfowler.com، 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007.
- توثيق Bazel، «Hermeticity». <https://bazel.build/basics/hermeticity>
- Testcontainers. <https://testcontainers.com/>
