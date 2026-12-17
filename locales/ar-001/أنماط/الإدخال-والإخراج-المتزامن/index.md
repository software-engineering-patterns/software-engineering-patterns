---
title: الإدخال والإخراج المتزامن
slug: الإدخال-والإخراج-المتزامن
category: anti-patterns
kind: anti-pattern
summary: سد الخيط المستدعي أو حلقة الأحداث بينما تكتمل عملية إدخال وإخراج، فلا تستطيع العملية أداء عمل آخر في الأثناء.
aliases:
  - الإدخال والإخراج المتزامن
  - الإدخال والإخراج الحاجب
  - التزامن فوق اللاتزامن
  - Synchronous I/O
  - Blocking I/O
  - Sync-over-Async
tags:
  - performance
  - concurrency
  - asynchronous-programming
  - scalability
related:
  - حلقة-الأحداث
  - الانتظار-المشغول
  - جحيم-الاستدعاءات-الراجعة
  - مجمّع-الخيوط
  - المستقبل-والوعد
  - الطلب-والرد-غير-المتزامن
  - الإدخال-والإخراج-الثرثار
  - المفاعل
---
# الإدخال والإخراج المتزامن

## ملخص

الإدخال والإخراج المتزامن يعني أن خيطًا، أو في Node.js [حلقة الأحداث](https://en.wikipedia.org/wiki/Event_loop) الوحيدة، يقبع خاملًا أثناء انتظار انتهاء قراءة من القرص، أو استدعاء شبكة، أو استعلام قاعدة بيانات. وأثناء انتظاره، لا يستطيع خدمة أي أحد آخر. وفي خادم بخيط لكل طلب، يهدر ذلك الخيوط والذاكرة حتى يُستنزف المجمّع. وفي بيئة تشغيل حلقة الأحداث، يجمّد استدعاء حاجب واحد كل طلب في العملية. والإصلاح استخدام واجهات [الإدخال والإخراج غير المتزامن](https://en.wikipedia.org/wiki/Asynchronous_I/O) التي توفرها منصتك أصلًا، من الطرف إلى الطرف.

## أسماء أخرى

يسميه كتالوج أنماط الأداء المضادة في Azure من Microsoft باسم Synchronous I/O. ويقول المطورون أيضًا «الإدخال والإخراج الحاجب»، وفي أوساط .NET يصف «التزامن فوق اللاتزامن» (sync-over-async) المتغير الذي يحجب فيه الكود على نتيجة عملية غير متزامنة (مثلًا `.Result` أو `.Wait()`). وفي Node.js، الشكل الأشيع استدعاء دوال `*Sync` مثل `readFileSync` من معالج طلب.

## الأعراض

- **وحدة معالجة منخفضة، وزمن استجابة عالٍ، وإنتاجية منخفضة.** الخادم خامل في الغالب، ومع ذلك تصطف الطلبات. والاختناق انتظار، لا حساب.
- **تجويع مجمّع الخيوط.** في بيئات التشغيل القائمة على الخيوط، يتسلق عدد الخيوط المشغولة إلى حد المجمّع، وتنتظر الطلبات الجديدة خيطًا، وتحقن بيئة التشغيل ببطء مزيدًا من الخيوط، مستخدمةً الذاكرة للمكدسات.
- **تأخر حلقة الأحداث.** في Node.js، تقفز مقاييس تأخر حلقة الأحداث، وتنتهي مهل فحوص الصحة، وتصبح الطلبات غير المترابطة بطيئة كلما لمس طلب واحد ملفًا كبيرًا أو موردًا بطيئًا.
- **زمن استجابة يتناسب مع أبطأ تبعية للجميع.** يؤخر استدعاء بطيء واحد طلبات لا تستخدم تلك التبعية أصلًا.
- **روائح الكود.** `readFileSync`، و`execSync`، و`pbkdf2Sync`، و`zlib.gzipSync` في المعالجات؛ و`.Result`، أو `.Wait()`، أو `Thread.sleep` في كود الخادم؛ واستدعاءات عميل HTTP متزامنة داخل طرق غير متزامنة.

## الأسباب

- **الواجهات المتزامنة أبسط كتابةً.** يُقرأ الاستدعاء الحاجب من الأعلى إلى الأسفل؛ وكان الكود غير المتزامن المبكر بالاستدعاءات الراجعة أصعب تتبعًا. ويزيل `async`/`await` الحديث معظم ذلك العذر.
- **كود مكتوب للنصوص البرمجية نُقل إلى الخوادم.** `readFileSync` لا بأس به في أداة سطر أوامر أو عند البدء، ثم يُعاد استخدامه في معالج طلب.
- **مكتبات قديمة بلا واجهات غير متزامنة.** لا تقدم المشغّلات أو حزم SDK الأقدم إلا استدعاءات حاجبة.
- **ترحيل جزئي.** يستدعي متحكم غير متزامن مستودعًا متزامنًا، أو تحجب طريقة متزامنة على أخرى غير متزامنة، فتضيع الفائدة.
- **حجب مخفي.** مكتبة تسجيل تكتب إلى القرص بتزامن، أو قارئ إعدادات يعيد قراءة ملف لكل استدعاء، أو دالة تجزئة ثقيلة على وحدة المعالجة تحجب بقدر ما يحجب الإدخال والإخراج.

## العواقب

- **قابلية توسع ضعيفة.** يُحد التزامن بالخيوط (في خوادم الخيط لكل طلب) أو بخيط واحد (في خوادم حلقة الأحداث) بدلًا من سعة الموارد الحقيقية. وهذا لب [مشكلة C10k](https://en.wikipedia.org/wiki/C10k_problem).
- **ذاكرة مهدرة.** يحتفظ كل خيط محجوب بمكدس، كثيرًا نحو ميغابايت افتراضيًا، لا يفعل شيئًا.
- **سد رأس الطابور.** في حلقة الأحداث، تؤخر عملية متزامنة بطيئة واحدة كل طلب، ومؤقت، وفحص صحة آخر في العملية.
- **بطء متتالٍ.** تنتهي مهل المستدعين ويعيدون المحاولة، مضيفين حملًا، ما قد يميل إلى [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/).
- **جمود في بعض بيئات التشغيل.** الحجب على نتيجة غير متزامنة أثناء احتجاز سياق تزامن قد يسبب جمودًا، إخفاق .NET معروف.

## مثال

تعيد خدمة وثائق في Node.js ملفات PDF للفواتير. تقرأ قالبًا من القرص، وتعرض، وتضغط، وتكتب سطر تدقيق، وتتحقق من رمز تنزيل بتجزئة على نمط كلمات المرور. وكل خطوة تستخدم الواجهة المتزامنة.

```typescript
import { createServer } from "node:http";
import { readFileSync, appendFileSync } from "node:fs";
import { pbkdf2Sync, timingSafeEqual } from "node:crypto";
import { gzipSync } from "node:zlib";

declare function renderInvoice(template: Buffer, invoiceId: string): Buffer;
declare function lookupTokenRecord(invoiceId: string): { salt: string; hash: Buffer };

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const invoiceId = url.searchParams.get("id") ?? "";
  const token = url.searchParams.get("token") ?? "";

  // CPU-heavy, blocks the event loop for tens of milliseconds.
  const record = lookupTokenRecord(invoiceId);
  const derived = pbkdf2Sync(token, record.salt, 210_000, 32, "sha256");
  if (!timingSafeEqual(derived, record.hash)) {
    res.writeHead(403).end();
    return;
  }

  const template = readFileSync("/srv/templates/invoice.tmpl");    // disk I/O, blocks
  const pdf = renderInvoice(template, invoiceId);
  const body = gzipSync(pdf);                                       // CPU work, blocks
  appendFileSync("/var/log/invoice-downloads.log", `${new Date().toISOString()} ${invoiceId}\n`); // blocks

  res.writeHead(200, { "content-type": "application/pdf", "content-encoding": "gzip" });
  res.end(body);
}).listen(8080);
```

تحت حمل خفيف يبدو هذا سريعًا. ومع 200 تنزيل متزامن، يحجب كل طلب حلقة الأحداث الوحيدة لاشتقاق المفتاح، وقراءات القرص، والضغط، وكتابة السجل، واحدة تلو الأخرى. وتُخدم الطلبات بتسلسل صارم. ويتسلق زمن الاستجابة p99 إلى ثوانٍ، وتنتهي مهلة مجسّ الجاهزية، ويعيد المنسّق تشغيل عملية سليمة تمامًا.

## الحل بعد إعادة الهيكلة

استخدم واجهات غير متزامنة للإدخال والإخراج، وادفع العمل الثقيل على وحدة المعالجة إلى مجمّع عمال بيئة التشغيل، وتدفّق الأجسام الكبيرة بدلًا من تخزينها مؤقتًا كاملة، وخزّن مؤقتًا ما لا يتغير. والمعالج `async` من الأعلى إلى الأسفل، فتبقى حلقة الأحداث حرة بين الخطوات.

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pbkdf2, timingSafeEqual } from "node:crypto";
import { createGzip } from "node:zlib";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";

const pbkdf2Async = promisify(pbkdf2); // runs on libuv's thread pool, not the event loop

declare function renderInvoice(template: Buffer, invoiceId: string): Promise<Buffer>;
declare function lookupTokenRecord(invoiceId: string): Promise<{ salt: string; hash: Buffer }>;

// Read the template once and reuse it; it changes only on deploy.
let templatePromise: Promise<Buffer> | undefined;
const loadTemplate = () => (templatePromise ??= readFile("/srv/templates/invoice.tmpl"));

// One append stream for the process; writes are buffered and asynchronous.
const auditLog = createWriteStream("/var/log/invoice-downloads.log", { flags: "a" });

async function isTokenValid(invoiceId: string, token: string): Promise<boolean> {
  const record = await lookupTokenRecord(invoiceId);
  const derived = await pbkdf2Async(token, record.salt, 210_000, 32, "sha256");
  return timingSafeEqual(derived, record.hash);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const invoiceId = url.searchParams.get("id") ?? "";
    const token = url.searchParams.get("token") ?? "";

    if (!(await isTokenValid(invoiceId, token))) {
      res.writeHead(403).end();
      return;
    }

    const pdf = await renderInvoice(await loadTemplate(), invoiceId);
    auditLog.write(`${new Date().toISOString()} ${invoiceId}\n`);

    res.writeHead(200, { "content-type": "application/pdf", "content-encoding": "gzip" });
    await pipeline(Readable.from([pdf]), createGzip(), res); // compress in chunks with backpressure
  } catch (error) {
    if (!res.headersSent) res.writeHead(500).end();
    else res.destroy(error as Error);
  }
}).listen(8080);
```

التغييرات الرئيسية:

- **واجهات ملفات وتشفير غير متزامنة.** يسلّم `readFile` وشكل الاستدعاء الراجع من `pbkdf2` العمل إلى مجمّع خيوط libuv ويستأنفان المعالج حين يكتمل. وتخدم حلقة الأحداث طلبات أخرى في الأثناء.
- **ضغط متدفق.** يضغط `pipeline` على أجزاء ويحترم [الضغط العكسي](../الضغط-العكسي/) من عميل بطيء، بدلًا من بناء المخزن المضغوط كاملًا في استدعاء متزامن واحد.
- **لا قراءات للبيانات الثابتة لكل طلب.** يُحمَّل القالب مرة، ما يزيل الإدخال والإخراج كليًا (انظر [غياب التخزين المؤقت](../غياب-التخزين-المؤقت/)).
- **تسجيل غير متزامن.** يجمّع تيار إلحاق واحد الكتابات في الخلفية.

في بيئات تشغيل الخيط لكل طلب مثل servlets في Java الكلاسيكية أو ASP.NET، ينطبق المبدأ نفسه بآليات مختلفة: استخدم مشغّلات قواعد بيانات وعملاء HTTP غير متزامنين، وأعِد `Task` أو `CompletableFuture` من المتحكمات، ولا تحجب أبدًا على نتيجة غير متزامنة. وتجعل الخيوط الافتراضية في Java الاستدعاءات الحاجبة رخيصة مجددًا لأعباء عمل كثيرة، ما يغير المقايضة، لكن الحجب داخل الأقسام المتزامنة أو الاستدعاءات الأصلية ما زال قد يثبّت الخيوط الحاملة.

إرشادات إضافية:

- **قِس تأخر حلقة الأحداث.** يكشف Node.js `perf_hooks.monitorEventLoopDelay()`. وأطلق تنبيهًا حين يتجاوز تأخر p99 بضع عشرات من الميلي ثواني.
- **افصل العمل المقيد بوحدة المعالجة.** لا يساعد الإدخال والإخراج غير المتزامن في الحسابات الطويلة على حلقة الأحداث. واستخدم خيوط العمال أو خدمة منفصلة للعرض الثقيل، أو معالجة الصور، أو تحليل JSON الكبير.
- **اجعله غير متزامن حتى القاع.** استدعاء حاجب واحد في منتصف سلسلة غير متزامنة يحجب الخيط بالقدر نفسه.
- **لا تفرط في التصحيح بالاستطلاع.** استبدال انتظار حاجب بحلقة تفحص علمًا هو [الانتظار المشغول](../الانتظار-المشغول/)، الذي يهدر وحدة المعالجة بدلًا من الخيوط.
- **العمليات الطويلة تستحق تفاعلًا مختلفًا.** إن كان طلب يستغرق دقائق بشكل مشروع، فاستخدم [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/) فيستطلع العميل أو يتلقى استدعاءً راجعًا، بدلًا من إبقاء اتصال مفتوحًا.

## متى تستخدمه

الإدخال والإخراج المتزامن الخيار الصائب المقصود في هذه المواقف:

- **البدء والإيقاف.** قراءة الإعدادات أو الشهادات بتزامن قبل أن يبدأ الخادم الاستماع بسيطة وغير ضارة.
- **أدوات سطر الأوامر والنصوص البرمجية.** برنامج لمستخدم واحد يفعل شيئًا واحدًا في كل مرة لا يكسب شيئًا من التعقيد غير المتزامن.
- **العمليات المحلية السريعة جدًا حيث يهيمن العبء غير المتزامن.** قراءة ملف صغير من نظام ملفات مدعوم بالذاكرة في حلقة ساخنة لمهمة دفعية قد تكون أسرع بتزامن.
- **بيئات تشغيل مصممة للحجب الرخيص.** اللغات ذات الخيوط الخفيفة، مثل goroutines في Go أو الخيوط الافتراضية في Java، تتيح لك كتابة كود على نمط حاجب بينما تعدد بيئة التشغيل الإدخال والإخراج تحت الغطاء.

## متى لا تستخدمه

- **في معالجات الطلبات لخوادم حلقة الأحداث.** استدعاء حاجب واحد يوقف كل طلب في العملية.
- **في خوادم الخيط لكل طلب تحت تزامن عالٍ.** تستنزف الخيوط المحجوبة المجمّع قبل أن تنشغل وحدة المعالجة بكثير.
- **حين تستدعي خدمات بعيدة.** زمن استجابة الشبكة غير متوقع؛ لا تحتجز خيطًا أو الحلقة له أبدًا.
- **حين تحجب على نتيجة غير متزامنة.** يجمع التزامن فوق اللاتزامن كلفة النموذجين وقد يسبب جمودًا.
- **في المكتبات التي يستخدمها آخرون.** لا يستطيع كود المكتبة معرفة نموذج التزامن لدى المستدعي، فينبغي أن يكشف واجهات غير متزامنة.

## أنماط ذات صلة

- [حلقة الأحداث](../حلقة-الأحداث/): نموذج التزامن الذي يكسره الإدخال والإخراج المتزامن بأوضح صورة.
- [المفاعل](../المفاعل/): النمط خلف الخوادم المدفوعة بالأحداث غير الحاجبة.
- [مجمّع الخيوط](../مجمّع-الخيوط/): المورد الذي تستنزفه الاستدعاءات الحاجبة في الخوادم القائمة على الخيوط.
- [المستقبل والوعد](../المستقبل-والوعد/): التجريد الذي يجعل الكود غير المتزامن مقروءًا بـ`async`/`await`.
- [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/): مشكلة المقروئية التي دفعت الفرق يومًا نحو الكود المتزامن.
- [الانتظار المشغول](../الانتظار-المشغول/): القريب الحارق لوحدة المعالجة؛ كلاهما يهدر الموارد أثناء الانتظار.
- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): يفصل العمليات الطويلة عن عمر الطلب.
- [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/): استدعاءات إدخال وإخراج صغيرة كثيرة؛ ومجتمعة مع الإدخال والإخراج المتزامن، يحجب كلٌّ منها.

## المراجع وقراءات إضافية

- Microsoft، «Synchronous I/O antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/synchronous-io/>
- Microsoft، «Performance antipatterns for cloud applications»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Node.js، «Overview of Blocking vs Non-Blocking». <https://nodejs.org/en/learn/asynchronous-work/overview-of-blocking-vs-non-blocking>
- Node.js، «Don't Block the Event Loop (or the Worker Pool)». <https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. يصف Reactor، وProactor، والأنماط ذات الصلة للخوادم غير الحاجبة.
- Dan Kegel، «The C10K problem»، 1999 ومراجعات لاحقة. <http://www.kegel.com/c10k.html>
- Wikipedia، «Asynchronous I/O». <https://en.wikipedia.org/wiki/Asynchronous_I/O>
- Wikipedia، «Event loop». <https://en.wikipedia.org/wiki/Event_loop>
