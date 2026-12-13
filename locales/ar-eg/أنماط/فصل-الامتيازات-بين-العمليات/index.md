---
title: فصل الامتيازات بين العمليات
slug: فصل-الامتيازات-بين-العمليات
category: security
kind: pattern
summary: قسّم البرنامج إلى جزء مميز صغير لا يجري إلا العمليات التي تحتاج امتيازًا وجزء غير مميز أكبر يعالج المدخلات غير الموثوقة، يصلهما واجهة ضيقة متحقق منها.
aliases:
  - فصل الامتيازات بين العمليات
  - Privsep
  - المراقب المميز
  - فصل العمليات
  - Privilege Separation
  - Privileged Monitor
  - Process Separation
tags:
  - least-privilege
  - process-isolation
  - attack-surface
  - containment
related:
  - مبدأ-أقل-الامتيازات
  - فصل-الامتيازات
  - صندوق-الرمل
  - الوساطة-الكاملة
  - اقتصاد-الآلية
  - الدفاع-المتعمق
  - الأمان-القائم-على-القدرات
  - إدارة-الأسرار
---
# فصل الامتيازات بين العمليات

## ملخص

يقسم فصل الامتيازات برنامجًا واحدًا إلى عمليتين على الأقل بحقوق مختلفة. تحمل عملية مميزة صغيرة مكتوبة بعناية (المراقب) المفاتيح، أو حقوق الجذر، أو البيانات الحساسة. وتتحدث عملية غير مميزة أكبر (العامل) مع العالم الخارجي وتحلل المدخلات غير الموثوقة. يطلب العامل من المراقب العمليات المميزة عبر واجهة ضيقة، ويفحص المراقب كل طلب. وإن استغل مهاجم العامل، يحصل على عملية لا تستطيع فعل شيء يُذكر بمفردها.

## أسماء أخرى

Privsep (مصطلح OpenSSH)، والمراقب المميز (Privileged Monitor)، وفصل العمليات (Process Separation).

## الغرض

تقليص مقدار الكود الذي يعمل بامتياز إلى الحد الأدنى، حتى يمكن اختراق الجزء الأكبر المعقد المعالج للمدخلات من البرنامج دون إعطاء المهاجم امتيازات البرنامج.

## المشكلة

خذ خدمة استردادات في متجر إلكتروني. تتلقى طلبات استرداد من أداة الدعم وخطافات ويب من مزود دفع، وتحللها، ثم ترسل تعليمات استرداد موقعة إلى المصرف. يعيش مفتاح التوقيع في ملف تقرؤه الخدمة، وتستمع الخدمة على المنفذ 443.

يعمل كل كود الخدمة عملية واحدة بمجموعة حقوق واحدة. ويشمل ذلك محلل HTTP، ومحلل JSON، ومكتبة multipart للمرفقات، ومتحقق توقيعات خطافات الويب، وبضع عشرات من الاعتماديات المتعدية. وأي علة أمان ذاكرة، أو تلويث نموذج أولي، أو عيب إلغاء تسلسل، أو اعتمادية خبيثة في أي مكان في تلك الحزمة تعمل بوصول كامل إلى مفتاح التوقيع. علة محلل واحدة، ويستطيع مهاجم توقيع استردادات اعتباطية إلى حسابه.

تدقيق كل سطر ميؤوس منه؛ فشجرة الاعتماديات وحدها مئات آلاف الأسطر. ومع ذلك لا تحتاج امتيازًا فعلًا إلا عمليتان في الخدمة كلها: قراءة المفتاح لتوقيع استرداد، وربط منفذ الشبكة. والمشكلة أن هاتين العمليتين تتشاركان فضاء عناوين مع كل شيء آخر.

## السياق والقوى المؤثرة

- **يجذب الامتياز المهاجمين.** العملية التي تحمل مفتاحًا أو تعمل جذرًا هي التي تستحق الاستغلال.
- **معالجة المدخلات حيث تعيش العلل.** المحللات، وآلات حالة البروتوكولات، ومكتبات الأطراف الثالثة كبيرة، ومعقدة، ومكشوفة.
- **العمليات المميزة قليلة وبسيطة.** وقّع هذا، وافتح ذلك الملف، واربط ذلك المنفذ، وانتقل إلى ذلك المستخدم. يسهل وصفها مجموعة صغيرة من الطلبات.
- **للتقسيم كلفة.** عمليتان تعنيان [اتصالًا بين العمليات](https://en.wikipedia.org/wiki/Inter-process_communication) (IPC)، وتسلسلًا، وأنماط فشل أكثر، وكودًا أكثر للنشر والاختبار.
- **التقسيم الساذج ينقل المشكلة.** إن فعل المراقب كل ما يطلبه العامل، فالمهاجم ببساطة يطلبه؛ و[النائب المرتبك](https://en.wikipedia.org/wiki/Confused_deputy_problem) ليس أفضل من عملية مشتركة.
- **تتغير احتياجات الامتياز مع الوقت.** قد يحتاج خادم الجذر ليبدأ، وهوية مستخدم بعد تسجيل الدخول، ولا شيء إطلاقًا أثناء تحليل طلب.

## الحل

حدد العمليات التي تحتاج امتيازًا. انقلها إلى عملية مراقب صغيرة تحتفظ بالامتياز ولا تفعل شيئًا آخر. وشغّل كل شيء آخر في عملية عامل تخلت عن كل حق تستطيعه: معرّف مستخدم منفصل غير مميز، و`chroot` أو رؤية نظام ملفات فارغة، ولا وصول إلى المفاتيح، ومثاليًا [صندوق الرمل](../صندوق-الرمل/). وصِل الاثنين ببروتوكول IPC ضيق تسمّي فيه كل رسالة عملية واحدة بمعاملات ذات أنواع.

يعامل المراقب كل طلب بصفته عدائيًا محتملًا، لأن العامل قد يكون مخترقًا أصلًا. يتحقق من المعاملات، ويفرض سياسته الخاصة (الحدود، والمعدلات، والحالة)، ويرفض أي شيء خارج البروتوكول. ولا يشغّل أبدًا أمرًا أو يقيّم تعبيرًا نيابة عن العامل.

يصف Provos وFriedl وHoneyman، الذين طبقوا هذا على OpenSSH، المراقب بصفته آلة حالة منتهية لا تسمح إلا بالطلبات الصالحة في الطور الحالي. قبل المصادقة، يجوز للعامل أن يطلب من المراقب فحص كلمة مرور أو توقيع مفتاح عام؛ وبعد المصادقة الناجحة، ينشئ المراقب عاملًا جديدًا بهوية المستخدم المصادَق ولا أكثر.

المشاركون:

- **المراقب**: العملية المميزة. صغيرة، ومدققة، ومملة بالتصميم.
- **العامل**: العملية غير المميزة. تعالج مدخلات الشبكة وكل التحليل.
- **قناة IPC**: أنبوب، أو زوج مقابس، أو قناة رسائل تحمل طلبات واستجابات ذات أنواع.
- **سياسة الطلبات**: قائمة المراقب للعمليات المسموحة، مع التحقق والحدود لكلٍّ منها.

لا تخلط هذا النمط بـ[فصل الامتيازات](../فصل-الامتيازات/)، مبدأ التصميم من Saltzer وSchroeder الذي يقول إن الإجراء الحساس ينبغي أن يتطلب شرطين مستقلين، مثل مفتاحين أو موافقتين. فصل الامتيازات بين العمليات، بالمعنى المستخدم هنا، يتعلق بتقسيم برنامج حتى يعمل معظمه دون امتياز. وهو تطبيق بنيوي لـ[مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/). وخلافًا لـ[صندوق الرمل](../صندوق-الرمل/)، الذي يحصر كودًا تعتبره عدائيًا، يجزّئ فصل الامتيازات برنامجك أنت، وكثيرًا ما يُعزل عامله في صندوق رمل طبقةً إضافية.

## البنية

```mermaid
flowchart LR
    Net((Internet)) -- untrusted requests --> W
    subgraph Worker[Worker: uid refunds-worker, no key, no secrets]
        W[HTTP and JSON parsing, business validation]
    end
    subgraph Monitor[Monitor: holds signing key, no network listener]
        M[Request policy and signer]
    end
    W -->|"sign-refund: orderId, amountCents"| M
    M -- signature or refusal --> W
    M -. bound socket handed over at start-up .-> W
    W -- signed instruction --> Bank((Bank API))
```

عند البدء، يقرأ المراقب مفتاح التوقيع ويربط المنفذ 443، ثم يبدأ العامل تحت مستخدم غير مميز ويمرر إليه مقبس الاستماع المربوط أصلًا. ومن ثم، لا يلمس الشبكة إلا العامل. وحين يحتاج توقيع استرداد، يرسل طلبًا صغيرًا ذا نوع؛ فيفحص المراقب المبلغ مقابل حدوده الخاصة ويوقّع حمولة يبنيها بنفسه. وحتى العامل المخترق كليًا لا يستطيع الحصول إلا على التوقيعات التي تسمح بها سياسة المراقب.

## مثال

يستخدم المثال العمليات الفرعية في Node.js على نظام POSIX. يبدأ المراقب جذرًا (أو بصلاحيات الملفات اللازمة)، ويحمّل مفتاح Ed25519، ويربط المنفذ، ويفرّع العامل بمعرّف مستخدم ومجموعة مختلفين.

```typescript
// monitor.ts: the privileged side. Keep this file small.
import { fork } from "node:child_process";
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";

export type MonitorRequest = { id: string; op: "sign-refund"; orderId: string; amountCents: number };
export type MonitorResponse =
  | { id: string; ok: true; payload: string; signature: string }
  | { id: string; ok: false; error: string };

const WORKER_UID = 2001;  // refunds-worker
const WORKER_GID = 2001;
const MAX_REFUND_CENTS = 50_000;
const DAILY_BUDGET_CENTS = 2_000_000;

const key: KeyObject = createPrivateKey(readFileSync("/etc/refunds/signing-key.pem")); // root-only file
let spentToday = 0;
let budgetDay = new Date().toISOString().slice(0, 10);
const signedOrders = new Set<string>();

function handle(req: MonitorRequest): MonitorResponse {
  if (req.op !== "sign-refund") return { id: req.id, ok: false, error: "unknown operation" };
  if (typeof req.orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(req.orderId)) {
    return { id: req.id, ok: false, error: "bad order id" };
  }
  if (!Number.isInteger(req.amountCents) || req.amountCents < 1 || req.amountCents > MAX_REFUND_CENTS) {
    return { id: req.id, ok: false, error: "amount outside limits" };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (today !== budgetDay) { budgetDay = today; spentToday = 0; signedOrders.clear(); }
  if (signedOrders.has(req.orderId)) return { id: req.id, ok: false, error: "already refunded today" };
  if (spentToday + req.amountCents > DAILY_BUDGET_CENTS) return { id: req.id, ok: false, error: "daily budget exhausted" };

  // The monitor builds the payload itself; the worker never supplies bytes to sign.
  const payload = JSON.stringify({ type: "refund", orderId: req.orderId, amountCents: req.amountCents, currency: "USD", issuedAt: new Date().toISOString() });
  spentToday += req.amountCents;
  signedOrders.add(req.orderId);
  return { id: req.id, ok: true, payload, signature: sign(null, Buffer.from(payload), key).toString("base64") };
}

const listener = createServer().listen(443, () => {
  const worker = fork(new URL("./worker.js", import.meta.url), [], {
    uid: WORKER_UID,
    gid: WORKER_GID,
    env: { NODE_ENV: "production", BANK_API_URL: "https://bank.example/refunds" }, // no secrets
    serialization: "json",
  });
  worker.send({ type: "listen" }, listener); // hand over the bound socket
  worker.on("message", (msg) => worker.send(handle(msg as MonitorRequest)));
  worker.on("exit", (code) => {
    console.error(`worker exited with ${code}; shutting down`);
    process.exit(1); // let the supervisor restart both, with fresh state
  });
});
```

يملك العامل كل الكود المعقد. لا يرى المفتاح أبدًا، ولا يبلغ الوظائف المميزة إلا عبر دالة واحدة ذات نوع:

```typescript
// worker.ts: the unprivileged side. Parsers, frameworks, and dependencies live here.
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Server } from "node:net";
import type { MonitorRequest, MonitorResponse } from "./monitor.js";

const pending = new Map<string, (res: MonitorResponse) => void>();

process.on("message", (message: unknown, handle: unknown) => {
  const msg = message as MonitorResponse | { type: "listen" };
  if ("type" in msg && msg.type === "listen" && handle) {
    createServer(onRequest).listen(handle as Server);
    return;
  }
  const res = msg as MonitorResponse;
  pending.get(res.id)?.(res);
  pending.delete(res.id);
});

function requestRefundSignature(orderId: string, amountCents: number): Promise<{ payload: string; signature: string }> {
  const req: MonitorRequest = { id: randomUUID(), op: "sign-refund", orderId, amountCents };
  return new Promise((resolve, reject) => {
    pending.set(req.id, (res) => (res.ok ? resolve(res) : reject(new Error(res.error))));
    process.send!(req);
  });
}

async function onRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const body = await readJson(req, 8_192);         // untrusted parsing happens here, unprivileged
    const { orderId, amountCents } = body as { orderId: string; amountCents: number };
    const signed = await requestRefundSignature(orderId, amountCents);
    const bank = await fetch(process.env.BANK_API_URL!, {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": signed.signature },
      body: signed.payload,
    });
    res.writeHead(bank.ok ? 202 : 502).end();
  } catch (error) {
    res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: String(error) }));
  }
}

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw new Error("body too large");
  }
  return JSON.parse(raw);
}
```

لنفترض أن لمكتبة multipart في العامل علة تنفيذ كود عن بعد. يشغّل المهاجم الآن كودًا بصفته `refunds-worker`. لا يستطيع قراءة ملف المفتاح. ولا يستطيع أن يطلب من المراقب توقيع بايتات اعتباطية، لأن المراقب يبني الحمولة. وأقصى ما يستطيعه طلب استردادات ضمن سقف المراقب لكل استرداد وميزانيته اليومية، وهي أيضًا الأرقام نفسها التي يراقبها نظام الإنذار لديك. هذا يوم سيئ، لا كارثة.

ستصادق نسخة إنتاجية أيضًا المستدعين في العامل، وتفحص أن الطلب موجود ومدفوع في المراقب أو خدمة تالية، وتعزل العامل بـseccomp أو ملف تعريف حاوية، وتسجل كل قرار للمراقب في [مسار التدقيق](../مسار-التدقيق/).

## متى تستخدمه

- يحتاج برنامج مواجه للشبكة امتيازًا (الجذر، أو مفتاحًا خاصًا، أو اعتماد قاعدة بيانات بحقوق كتابة) لعدد صغير من العمليات المعرّفة جيدًا.
- يحلل البرنامج مدخلات معقدة يتحكم فيها المهاجم بكود كبير أو من أطراف ثالثة.
- تستطيع وصف العمليات المميزة قائمة قصيرة من الطلبات ذات الأنواع يستطيع المراقب التحقق منها بشروطه الخاصة.
- تحتاج أطوار مختلفة من الجلسة حقوقًا مختلفة، مثل قبل المصادقة وبعدها.
- يتضمن نموذج تهديداتك اعتماديات مخترقة، وتريدها أن تعمل دون وصول إلى الأسرار.

## متى لا تستخدمه

- لا يحتاج البرنامج أي امتياز إطلاقًا؛ شغّله ببساطة مستخدمًا غير مميز وفق [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/).
- العمليات المميزة واسعة ومفتوحة النهاية («شغّل هذا الاستعلام»، «اقرأ هذا المسار»). المراقب الذي يمررها نائب مرتبك؛ أعد تصميم العمليات أولًا.
- البرنامج كله صغير وبسيط بما يكفي للتدقيق، والعملية الإضافية ستضيف تعقيدًا أكثر مما تزيل.
- يمكن إسقاط الامتياز كليًا بعد البدء. قد يكون ربط منفذ ثم استدعاء `setuid` إلى مستخدم غير مميز، أو تلقي المقابس من مدير الخدمات، كل ما تحتاجه.
- تستطيع نقل العملية المميزة إلى خدمة منفصلة، مثل خدمة إدارة مفاتيح توقّع عند الطلب. هذا فصل امتيازات عبر الآلات، وكثيرًا ما يكون أنسب لعمليات النشر السحابية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| علة في الجزء الكبير المكشوف لا تمنح الامتيازات | عمليات أكثر، وكود IPC، وأنماط فشل للمعالجة |
| الكود المميز صغير بما يكفي للمراجعة بعناية | يتطلب تصميم بروتوكول طلبات ضيق آمن تفكيرًا حقيقيًا |
| تحد السياسات في المراقب الضرر حتى بعد الاختراق | يضيف IPC كمونًا إلى كل عملية مميزة |
| يعمل جيدًا مع صندوق الرمل، وchroot، وseccomp للعامل | خاص بالمنصة: تختلف معرّفات المستخدمين، وتمرير واصفات الملفات، وواجهات العمليات البرمجية |
| يجعل الحد الأمني صريحًا وقابلًا للاختبار | يعطي المراقب المهمل الذي يثق بعامله إحساسًا زائفًا بالأمان |

التوتر المحوري بين ضيق الواجهة وراحة البرنامج. المراقب الذي يقدم «وقّع هذه البايتات» سهل الاستخدام ويكاد يكون عديم القيمة؛ والذي يقدم «وقّع استردادًا بـ500 دولار على الأكثر لطلب لم يُسترد اليوم» أكثر أمانًا ويتطلب أن يفهم المراقب النطاق. استهدف أضيق واجهة يستطيع العامل التعايش معها، وادفع القرارات التي تحد الضرر إلى المراقب، وأبقِ المراقب صغيرًا بما يكفي ليقرأه شخص واحد كاملًا.

## ملاحظات التنفيذ

- **أبقِ المراقب صغيرًا جدًا.** لا أطر، واعتماديات دنيا، ولا تحليل لصيغ معقدة. حجمه حجته الأمنية، تماشيًا مع [اقتصاد الآلية](../اقتصاد-الآلية/).
- **دع المراقب يبني ما يوقّعه أو ينفذه.** اقبل معاملات منظمة، لا كتلًا معتمة للتوقيع أو أوامر للتشغيل أبدًا.
- **تحقّق من كل طلب**، عند كل استدعاء، كما تتطلب [الوساطة الكاملة](../الوساطة-الكاملة/)؛ فقد يكذب العامل.
- **أسقط الامتيازات في العامل بلا رجعة.** اضبط المجموعة قبل المستخدم، وتحقق من نجاح الانتقال، وتأكد أن العامل لا يستطيع استعادة الامتياز (لا معرّف مستخدم محفوظ، ولا واصفات ملفات موروثة إلى الأسرار). وتمرير `uid` و`gid` وقت التفريع يتجنب تشغيل كود العامل جذرًا أبدًا.
- **احصر العامل أكثر.** جذر فارغ للقراءة فقط (يستخدم OpenSSH `/var/empty`)، ومرشّح seccomp، ولا أسرار في البيئة تحوّل العامل إلى [صندوق الرمل](../صندوق-الرمل/).
- **افشل مغلقًا.** إن مات العامل أو أساء التصرف، أعد التشغيل بنظافة بدلًا من الثقة بحالته. وإن لم يكن المراقب متأكدًا، فليرفض.
- **اختبر الحد.** اكتب اختبارات ترسل طلبات مشوهة، وخارج الترتيب، وخارج السياسة مباشرة إلى المراقب، كما سيفعل عامل مخترق.

## استخدامات معروفة

- استخدم OpenSSH فصل الامتيازات منذ 2002: يعالج ابن غير مميز في chroot بروتوكول الشبكة قبل المصادقة، ويجري مراقب مميز فحوص المصادقة.
- بُني Postfix من عمليات صغيرة كثيرة بامتيازات متمايزة، تنسقها عملية رئيسية؛ ومعظمها لا يعمل جذرًا أبدًا.
- يفصل qmail مكوّناته إلى عمليات تحت معرّفات مستخدمين مختلفة، وهو تصميم راجعه Daniel J. Bernstein في ورقته عام 2007 عن أمن qmail.
- تحمل عملية المتصفح في Chromium الامتيازات وتتوسط الطلبات، بينما تعمل عمليات العارض التي تحلل محتوى الويب بحقوق قليلة جدًا.
- يطبق OpenBSD فصل الامتيازات عبر كثير من خوادم النظام الأساسي، وكثيرًا ما يقرنه بـ`pledge` و`unveil`.

## أنماط ذات صلة

- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): المبدأ؛ وفصل الامتيازات طريقة بنيوية لتطبيقه داخل برنامج واحد.
- [فصل الامتيازات](../فصل-الامتيازات/): فكرة مختلفة باسم مشابه، تتطلب شرطين مستقلين لإجراء حساس.
- [صندوق الرمل](../صندوق-الرمل/): يحصر الكود في صندوق بحدود صريحة؛ وكثيرًا ما يُطبق على العامل.
- [الوساطة الكاملة](../الوساطة-الكاملة/): يفحص المراقب كل طلب، في كل مرة.
- [اقتصاد الآلية](../اقتصاد-الآلية/): سبب وجوب بقاء المراقب صغيرًا وبسيطًا.
- [الدفاع المتعمق](../الدفاع-المتعمق/): فصل الامتيازات طبقة واحدة، بجانب صندوق الرمل والمراقبة.
- [الأمان القائم على القدرات](../الأمان-القائم-على-القدرات/): تمرير مقبس مربوط إلى العامل تسليم قدرة، يمنح صلاحية واحدة بالضبط.
- [إدارة الأسرار](../إدارة-الأسرار/): تبقي المفاتيح خارج بيئة العامل كليًا.

## المراجع وقراءات إضافية

- Niels Provos وMarkus Friedl وPeter Honeyman، «Preventing Privilege Escalation»، Proceedings of the 12th USENIX Security Symposium، 2003. <https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- Niels Provos، «Privilege Separated OpenSSH». <http://www.citi.umich.edu/u/provos/ssh/privsep.html>
- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Daniel J. Bernstein، «Some thoughts on security after ten years of qmail 1.0»، 2007. <https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- توثيق Postfix، «Postfix Architecture Overview». <https://www.postfix.org/OVERVIEW.html>
- Adam Barth وCollin Jackson وCharles Reis وفريق Google Chrome، «The Security Architecture of the Chromium Browser»، تقرير تقني من Stanford، 2008. <https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- ويكيبيديا، «Privilege separation». <https://en.wikipedia.org/wiki/Privilege_separation>
- ويكيبيديا، «Privilege escalation». <https://en.wikipedia.org/wiki/Privilege_escalation>
