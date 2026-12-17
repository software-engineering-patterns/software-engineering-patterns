---
title: الانتظار المشغول
slug: الانتظار-المشغول
category: anti-patterns
kind: anti-pattern
summary: ينتظر الكود شرطًا بفحصه مرارًا وتكرارًا في حلقة ضيقة، محرقًا وقت المعالج ومجوّعًا العمل الذي ينتظره.
aliases:
  - الانتظار المشغول
  - الدوران
  - الحلقة المشغولة
  - الاستطلاع الضيق
  - Busy Waiting
  - Busy-looping
  - Spinning
  - Tight polling
tags:
  - concurrency
  - performance
  - asynchronous-programming
  - resource-usage
related:
  - التعليق-المحروس
  - المستهلك-بالاستطلاع
  - المستهلك-الموجّه-بالأحداث
  - المراقب
  - التراجع-الأسي-مع-الارتعاش
  - كائن-المراقب
  - حلقة-الأحداث
  - عاصفة-إعادة-المحاولة
---
# الانتظار المشغول

## ملخص

الانتظار المشغول فحص شرط مرارًا في حلقة، دون تنازل، حتى يصبح صحيحًا: «هل الملف هناك بعد؟ هل القفل حر؟ هل انتهت المهمة؟». ولا يفعل الكود المنتظر شيئًا مفيدًا، ومع ذلك يستهلك نواة معالج، أو اتصال قاعدة بيانات، أو حصة واجهة برمجية طوال الوقت. وفي بيئة تشغيل أحادية الخيط مثل JavaScript قد يفعل أسوأ، فيسد [حلقة الأحداث](https://en.wikipedia.org/wiki/Event_loop) نفسها التي كانت ستجعل الشرط صحيحًا، فلا ينتهي الانتظار أبدًا.

## أسماء أخرى

الحلقة المشغولة (Busy-looping)، أو الدوران (spinning)، أو الانتظار بالدوران (spin-waiting). ويغطي مقال Wikipedia عن [الانتظار المشغول](https://en.wikipedia.org/wiki/Busy_waiting) منظور أنظمة التشغيل. وحين يمر الفحص عبر شبكة («استطلع نقطة نهاية الحالة بأسرع ما يمكن») كثيرًا ما يسميه الناس الاستطلاع الضيق (tight polling). و[قفل الدوران](https://en.wikipedia.org/wiki/Spinlock) شكل متعمد محدود من الانتظار المشغول، يُناقش تحت «متى تستخدمه».

## الأعراض

- **حلقة جسمها يفحص ويكرر فقط.** `while (!ready) {}`، أو `while (Date.now() < until) {}`، أو `for (;;) { if (await isDone()) break; }` بلا شيء بينها.
- **نواة مثبتة عند 100% أثناء «الخمول».** تُظهر العملية استخدامًا كاملًا لـCPU (وحدة المعالجة المركزية) في فترات ينبغي أن تكون فيها منتظرة.
- **واجهة مستخدم متجمدة أو خادم لا يستجيب.** في متصفح أو عملية Node.js، يسد الدوران المتزامن العرض، والمؤقتات، والطلبات الواردة.
- **فيضانات طلبات ضد تبعياتك.** تتلقى نقاط نهاية الحالة، أو جداول الطوابير، أو مخازن الكائنات آلاف الطلبات المتطابقة في الدقيقة من حفنة عملاء منتظرين.
- **انتظارات تطول تحت الحمل.** تتنافس الخيوط المنتظرة على النوى نفسها مع الخيوط العاملة التي تنتظرها، فكلما زاد المنتظرون، أبطأ العمل.
- **نوم مصنوع يدويًا.** «توقف» منفذ حلقةً تقرأ الساعة حتى يمضي وقت كافٍ.
- **استجابات مخنوقة أو محدودة المعدل.** أخطاء HTTP 429 (طلبات كثيرة جدًا) من مزوّد لا تستخدم واجهته البرمجية إلا لفحص حالة المهام.

## الأسباب

- **لا آلية إشعار، أو عدم معرفة بوجود واحدة.** إن لم يكن للمنتج طريقة لإرسال إشارة «انتهى»، فالاستطلاع الخيار الوحيد، وأبسط استطلاع بلا تأخير.
- **ترجمة «انتظر حتى X» حرفيًا.** حلقة تفحص X أكثر نسخ المتطلب مباشرة.
- **سوء فهم بيئة التشغيل.** المطورون المعتادون على الخيوط الاستباقية يكتبون دورانًا في JavaScript ويتوقعون أن يغير خيط آخر العلم؛ ولا يوجد خيط آخر.
- **الخوف من زمن الاستجابة.** إضافة تأخير تبدو كأنها تجعل النظام أبطأ، فيُترك التأخير عند الصفر.
- **اختبارات تنجح على جهاز المطور.** مع مستخدم واحد وحاسوب محمول خامل، تكون وحدة المعالجة المهدرة غير مرئية.
- **نسخ كود منخفض المستوى إلى سياقات عالية المستوى.** دوران معقول في نواة لبضع مئات من النانوثواني يُنسخ إلى كود تطبيق ينتظر ثوانٍ.

## العواقب

- **سعة وكلفة مهدرتان.** كل نواة دائرة نواة لا تؤدي عملًا حقيقيًا. وعلى البنية التحتية السحابية تدفع ثمنها مباشرة؛ وعلى الحواسيب المحمولة والهواتف تدفع من عمر البطارية والحرارة.
- **التجويع وانقلاب الأولوية.** خيط عالي الأولوية يدور على قفل يحمله خيط منخفض الأولوية قد يمنع الحامل من العمل، فلا يُحرَّر القفل أبدًا. وهذا خطر [انقلاب الأولوية](https://en.wikipedia.org/wiki/Priority_inversion) الكلاسيكي.
- **جمود في بيئات التشغيل أحادية الخيط.** في JavaScript لا يستطيع دوران متزامن أبدًا ملاحظة تغيير أجراه استدعاء راجع، لأن الاستدعاءات الراجعة لا تعمل إلا بعد أن يعود الدوران.
- **حمل ذاتي على الخدمات المشتركة.** يحوّل الاستطلاع الضيق بضعة عملاء منتظرين إلى حجب خدمة ضد قاعدة البيانات أو الواجهة البرمجية التي يستطلعونها، وحين تتباطأ تلك الخدمة، يتحول الاستطلاع إلى [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/).
- **قابلية توسع ضعيفة.** يتوسع المنتظرون خطيًا مع الحمل ويستهلكون الموارد سواء تغير شيء أم لا.
- **اقتران مخفي بالتوقيت.** الكود الذي «يعمل» لأن دورانًا يصادف أن يدوم بما يكفي ينكسر على عتاد أسرع أو أبطأ.

## مثال

تطلب خدمة تقارير من مستودع بيانات تصدير تقرير كبير، ثم تنتظر ظهور ملف التصدير في تخزين الكائنات قبل إرسال رابط تنزيل بالبريد.

```typescript
interface ObjectStore {
  exists(key: string): Promise<boolean>;
  signedUrl(key: string, ttlSeconds: number): Promise<string>;
}
interface Warehouse { startExport(reportId: string, targetKey: string): Promise<void> }
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    // Busy wait: thousands of storage requests per minute until the file lands.
    const deadline = Date.now() + 15 * 60_000;
    while (!(await this.store.exists(key))) {
      if (Date.now() > deadline) throw new Error(`export ${reportId} timed out`);
    }

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// A "sleep" elsewhere in the same codebase, used between batch retries.
export function pause(ms: number): void {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    // Blocks the event loop: no requests, timers, or I/O run meanwhile.
  }
}
```

يعني `await` داخل الحلقة أن حلقة الأحداث ليست مسدودة تمامًا، فمن السهل تفويت الخطأ في المراجعة. لكن كل تكرار يطلق طلب تخزين جديدًا لحظة عودة السابق. وتصدير يستغرق خمس دقائق يولّد عشرات الآلاف من استدعاءات `exists`، كلٌّ منها قابل للفوترة وكلٌّ منها محسوب ضد حدود طلبات مزوّد التخزين. وشغّل خمسين تصديرًا في ذروة نهاية الشهر فيبدأ عميل التخزين بتلقي أخطاء الخنق، التي تبطئ كل جزء آخر من النظام يستخدم الحاوية نفسها.

ودالة `pause` أسوأ: إنها دوران خالص لوحدة المعالجة. وأثناء عملها، لا تستطيع عملية Node.js تقديم فحص صحة، فقد يقرر المنسّق أن العملية ميتة ويعيد تشغيلها في منتصف دفعة.

## الحل بعد إعادة الهيكلة

أفضل إصلاح الكف عن السؤال والبدء بالتبليغ. وحين يستحيل ذلك، اسأل بأدب: بتأخير، وفاصل متنامٍ، وموعد نهائي، وطريقة للإلغاء.

**فضّل الإشعار.** تستطيع مخازن كائنات كثيرة نشر حدث حين يُنشأ كائن، وتستدعي أنظمة مهام كثيرة [خطاف الويب](../خطاف-الويب/) أو تنشر رسالة حين تكتمل مهمة. فيشترك الكود المنتظر بدلًا من الاستطلاع، وهو شكل [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/). وداخل عملية، يعطيك `EventEmitter` و`events.once` الشيء نفسه.

```typescript
import { EventEmitter, once } from "node:events";

// Fed by an object-created notification from storage (queue consumer not shown).
export const storageEvents = new EventEmitter();

export async function waitForObject(key: string, signal: AbortSignal): Promise<void> {
  for (;;) {
    const [createdKey] = (await once(storageEvents, "object-created", { signal })) as [string];
    if (createdKey === key) return;
  }
}
```

**حين يجب أن تستطلع، استطلع مع التراجع.** إن لم يقدم المنتج إشعارًا، فاستخدم حلقة [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/) تنام بين الفحوص، وتنمّي الفاصل، وتضيف ارتعاشًا حتى لا يتزامن منتظرون كثر، وتحترم موعدًا نهائيًا عبر `AbortSignal`.

```typescript
import { setTimeout as sleep } from "node:timers/promises";

interface PollOptions { initialDelayMs: number; maxDelayMs: number; signal: AbortSignal }

export async function pollUntil(check: () => Promise<boolean>, opts: PollOptions): Promise<void> {
  let delay = opts.initialDelayMs;
  while (!(await check())) {
    const jittered = delay / 2 + Math.random() * (delay / 2);
    await sleep(jittered, undefined, { signal: opts.signal }); // throws AbortError on timeout
    delay = Math.min(delay * 2, opts.maxDelayMs);
  }
}

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    await pollUntil(() => this.store.exists(key), {
      initialDelayMs: 2_000,
      maxDelayMs: 30_000,
      signal: AbortSignal.timeout(15 * 60_000),
    });

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// Usage
// await new ReportExporter(warehouse, store, mailer).exportAndNotify("rpt-2026-11", "finance@example.com");
```

يكلف تصدير بخمس دقائق الآن نحو عشرين طلب تخزين بدلًا من عشرات الآلاف، وتبقى حلقة الأحداث حرة طوال الوقت. ويتبع الفاصل المتنامي المنطق نفسه لـ[التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/) لإعادات المحاولة.

**استبدل بالنوم الدوّار مؤقتات حقيقية.** يتنازل `await sleep(ms)` من `node:timers/promises` لحلقة الأحداث. وفي خيوط العمال التي تتشارك الذاكرة، يسد `Atomics.wait` عاملًا بكفاءة حتى يستدعي خيط آخر `Atomics.notify`، دون حرق وحدة المعالجة.

**بين الخيوط، استخدم شرطًا لا علمًا.** في اللغات متعددة الخيوط الأداة القياسية [متغير الشرط](https://en.wikipedia.org/wiki/Condition_variable) داخل [مراقب](https://en.wikipedia.org/wiki/Monitor_(synchronization)): ينام الخيط المنتظر حتى يرسل خيط آخر إشارة بأن الحالة تغيرت. وهذا نمط [التعليق المحروس](../التعليق-المحروس/)، ويحزمه [كائن المراقب](../كائن-المراقب/). والطوابير الحاجبة، والإشارات، والمزاليج، والمستقبلات نسخ أعلى مستوى من الفكرة نفسها.

## متى تستخدمه

الدوران تقنية مشروعة في بضعة أماكن ضيقة، حيث يكون الانتظار المتوقع أقصر من كلفة الخلود إلى النوم والاستيقاظ مجددًا:

- **أقفال الدوران في الأنوية وبيئات التشغيل.** على معالج متعدد، قفل يُحمل لبضع عشرات من التعليمات أرخص للدوران عليه من الحجب عليه، لأن تبديل السياق يكلف أكثر من الانتظار. وتستخدم أنوية أنظمة التشغيل والمكتبات الخالية من الأقفال هذا عن عمد.
- **أقفال تكيفية تدور لفترة وجيزة، ثم تحجب.** كثير من تنفيذات الأقفال المتبادلة في بيئات التشغيل تدور لوقت قصير محدود قبل ركن الخيط، فتحصل على أفضل ما في العالمين.
- **كود العتاد والأنظمة المضمنة.** انتظار بضع ميكروثوانٍ لسجل جهاز حين لا توجد مقاطعة، أو على متحكم دقيق ليس لديه شيء آخر يشغّله، تقنية عادية.
- **أنظمة زمن استجابة فائق الانخفاض بنوى مخصصة.** تثبّت بعض أنظمة التداول ومعالجة الحزم خيطًا على نواة وتستطلع طابورًا باستمرار، مقايضةً نواة كاملة بأقل زمن تفاعل ممكن. وهذا قرار سعة متعمد، لا حادث.

في كل حالة يكون الدوران محدودًا، ومقيسًا، ويعمل حيث لا يحتاج شيء آخر النواة.

## متى لا تستخدمه

- **في JavaScript وغيرها من بيئات التشغيل أحادية الخيط بحلقة أحداث.** الدوران المتزامن يسد الخيط الوحيد، والحلقة الضيقة غير المتزامنة تُغرق ما تفحصه.
- **حين يكون الانتظار المتوقع ميلي ثوانٍ أو أطول.** كل ما يتضمن I/O (الإدخال والإخراج)، أو شبكة، أو عملية أخرى ينبغي أن يحجب أو يشترك، لا أن يدور.
- **حين يستدعي الفحص خدمة مشتركة أو مقيسة.** استطلاع واجهة برمجية أو قاعدة بيانات دون تأخير يكلف مالًا وسعة للجميع.
- **حين يستطيع المنتج إشعارك.** استخدم الإشعار. والاستطلاع هو البديل الاحتياطي، والاستطلاع المشغول ليس البديل الصحيح أبدًا.
- **على العتاد العامل بالبطارية أو المشترك.** الهواتف، والحواسيب المحمولة، والخوادم متعددة المستأجرين تدفع كلها ثمن الدورات المهدرة.
- **حين يكون المنتظرون أكثر من النوى.** تتنافس الخيوط الدائرة مع الخيوط التي تنتظرها.

## أنماط ذات صلة

- [التعليق المحروس](../التعليق-المحروس/): الطريقة الصحيحة داخل العملية لانتظار شرط، بالنوم حتى الإشعار.
- [كائن المراقب](../كائن-المراقب/): يجمع قفلًا ومتغيرات شرط حتى يكون الانتظار آمنًا وفعالًا.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): الاستطلاع منجزًا كما ينبغي، بفواصل وحدود؛ والانتظار المشغول استطلاع أُزيل منه الفاصل.
- [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/) و[المراقب](../المراقب/): يستبدلان بالسؤال التبليغ.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): تقنية تنمية الفاصل نفسها مطبقة على إعادات المحاولة.
- [حلقة الأحداث](../حلقة-الأحداث/): نموذج بيئة التشغيل الذي يسده الدوران المتزامن تمامًا.
- [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/): قريب وثيق على مستوى النظام، حيث يعيد عملاء كثر المحاولة بسرعة كبيرة ويضخّمون انقطاعًا.

## المراجع وقراءات إضافية

- Wikipedia، «Busy waiting». <https://en.wikipedia.org/wiki/Busy_waiting>
- Wikipedia، «Spinlock». <https://en.wikipedia.org/wiki/Spinlock>
- Maurice Herlihy وNir Shavit، *The Art of Multiprocessor Programming*، Morgan Kaufmann، 2008. تشرح الفصول عن أقفال الدوران والتنافس متى يؤتي الدوران ثماره ومتى لا يفعل.
- Abraham Silberschatz وPeter Baer Galvin وGreg Gagne، *Operating System Concepts*، Wiley. تناقش فصول مزامنة العمليات الانتظار المشغول في الإشارات وأقفال الدوران.
- Doug Lea، *Concurrent Programming in Java: Design Principles and Patterns*، الطبعة الثانية، Addison-Wesley، 1999. يغطي الطرق المحروسة وwait/notify بديلًا عن الدوران.
- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. يصف Monitor Object وأنماط المزامنة ذات الصلة.
- توثيق Node.js، «Events: events.once». <https://nodejs.org/api/events.html>
- MDN Web Docs، «Atomics.wait()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/wait>
