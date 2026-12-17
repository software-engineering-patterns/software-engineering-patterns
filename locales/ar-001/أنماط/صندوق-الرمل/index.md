---
title: صندوق الرمل
slug: صندوق-الرمل
category: security
kind: pattern
summary: شغّل الكود غير الموثوق أو الخطر داخل بيئة محصورة يُحدّ وصولها إلى الملفات، والشبكة، واستدعاءات النظام، والذاكرة، والوقت، حتى يبقى الضرر داخل الصندوق مهما فعل.
aliases:
  - صندوق الرمل
  - العزل في صندوق رمل
  - الحصر
  - السجن
  - Sandbox
  - Sandboxing
  - Confinement
  - Jail
tags:
  - isolation
  - untrusted-code
  - containment
  - least-privilege
related:
  - فصل-الامتيازات-بين-العمليات
  - مبدأ-أقل-الامتيازات
  - الأمان-القائم-على-القدرات
  - الدفاع-المتعمق
  - الحاجز-المانع
  - الإعدادات-الافتراضية-الآمنة-عند-الفشل
  - الإضافة
  - ترميز-المخرجات
---
# صندوق الرمل

## ملخص

يشغّل صندوق الرمل كودًا لا تثق به تمامًا (سكربت عميل، أو محلل مستندات، أو تبويب متصفح، أو إضافة من طرف ثالث) داخل بيئة تقيّد ما يستطيع لمسه. يقرر صندوق الرمل أي الملفات، ونقاط نهاية الشبكة، واستدعاءات النظام، ومقادير المعالج والذاكرة يجوز للكود استخدامها، ويفرض ذلك القرار من خارج الكود. وإن كان الكود خبيثًا أو استُغل، يكسب المهاجم السيطرة على الصندوق، لا على نظامك.

## أسماء أخرى

العزل في صندوق رمل (Sandboxing)، والحصر (Confinement)، والسجن (Jail، من سجون FreeBSD و«سجن» `chroot` الأقدم).

## الغرض

احتواء آثار الكود الذي قد يكون عدائيًا أو معيبًا بتنفيذه بمجموعة موارد وصلاحيات محدودة صراحة، يفرضها آلية لا يستطيع الكود إيقافها.

## المشكلة

تخيّل منصة سوق يكتب فيها البائعون دوال JavaScript صغيرة لتخصيص التسعير: «خصم 10% حين تحتوي السلة ثلاثة عناصر أو أكثر من متجري»، و«شحن مجاني إلى كندا أيام الثلاثاء». يحب البائعون ذلك. ويشغّل التنفيذ الأول كودهم بـ`new Function(source)` داخل خدمة التسعير.

خلال أسابيع، تواجه خدمة التسعير مشكلات. تحتوي قاعدة أحد البائعين حلقة لا نهائية عرضية، فيتعلق كل دفع يلمس منتجاته حتى تُقتل الحاوية. وتخصص قاعدة أخرى مصفوفة ضخمة فتنفد ذاكرة العملية، مسقطة عمليات دفع كل بائع آخر معها. ثم يقدم باحث أمني قاعدة تقرأ `process.env`، فتجد كلمة مرور قاعدة البيانات ومفتاح الواجهة البرمجية لمزود الدفع، وترسلهما إلى خادم يتحكم فيه الباحث بـ`fetch`.

يجرب الفريق بعدها وحدة `vm` في Node، التي تشغّل الكود في سياق عام منفصل. يقول توثيق Node.js صراحة إن وحدة `vm` ليست آلية أمان، وتبلغ بضع حيل معروفة عبر سلاسل المُنشئات كائن `process` للمضيف على أي حال. الكود في العملية نفسها، بالذاكرة نفسها وحقوق نظام التشغيل نفسها، فلا يقف بين بائع ومفاتيح الدفع إلا سياج على مستوى اللغة.

## السياق والقوى المؤثرة

- **يجب أن يعمل الكود.** إيقاف الميزة أو مراجعة كل سكربت يدويًا لا يتوسع، والقيمة التجارية في تشغيل كود العملاء.
- **يجب أن يصمد العزل أمام النية.** يسهل احتواء العلل العرضية؛ ويسبر المهاجم المصمم بحثًا عن أضعف طبقة، بما فيها العلل في بيئة تشغيل اللغة نفسها.
- **تكلف الحدود القوية عبئًا.** آلة افتراضية لكل تنفيذ آمنة جدًا وبطيئة البدء. والتشغيل داخل العملية سريع ويكاد يستحيل تأمينه.
- **يحتاج الكود المعزول بعض القدرات.** تحتاج قاعدة تسعير السلة؛ ويحتاج عارض PDF ملف الإدخال ومكانًا لكتابة المخرجات. والوصول القليل جدًا يجعله عديم الفائدة.
- **الموارد جزء من الأمان.** الصندوق الذي لا يستطيع قراءة أسرارك لكنه يستطيع التهام كل نوى المعالج لا يزال يسقطك.
- **لكل طبقة عللها.** كان للنوى، وبيئات التشغيل، والمشرفات الافتراضية كلها ثغرات هروب، ما يدعو إلى تكديس أكثر من طبقة.

## الحل

نفّذ الكود غير الموثوق في نطاق حماية منفصل تُضبط صلاحياته قبل بدء الكود ويفرضها شيء لا يستطيع الكود بلوغه. أعطه مجموعة مدخلات صريحة ودنيا، واجمع مخرجًا مقيدًا، وعامل كل ما يعود بيانات غير موثوقة.

لصندوق الرمل عدة أبعاد، والحقيقي منها يعالجها كلها:

- **حد العزل**: ما يفصل الكود عن المضيف. تتراوح الخيارات من بيئات تشغيل اللغة (وحدة WebAssembly، أو عازل V8) عبر عمليات نظام التشغيل بمساحات الأسماء ومرشّحات استدعاءات النظام [seccomp](https://en.wikipedia.org/wiki/Seccomp)، إلى الحاويات بنوى في فضاء المستخدم (gVisor) والآلات الافتراضية الخفيفة (Firecracker).
- **القدرات**: الملفات المحددة، ووجهات الشبكة، ومتغيرات البيئة، والواجهات البرمجية التي يجوز للكود استخدامها. امنع افتراضيًا، وامنح صراحة.
- **حدود الموارد**: وقت المعالج، والوقت الفعلي، والذاكرة، وحجم الملفات، وعدد العمليات، وحجم المخرجات.
- **قناة الاتصال**: واجهة ضيقة منظمة بين المضيف وصندوق الرمل، مثل JSON عبر الإدخال والإخراج القياسيين، مع تحقق المضيف مما يعود.
- **دورة الحياة**: صندوق رمل جديد لكل تنفيذ، أو على الأقل لكل مستأجر، فلا يستطيع تشغيل ترك أفخاخ للتالي.

المشاركون:

- **المضيف**: تطبيقك الموثوق، الذي يعدّ المدخلات، ويطلق صندوق الرمل، ويفرض المهل، ويتحقق من المخرجات.
- **صندوق الرمل**: البيئة المحصورة والآلية التي تفرض حدودها.
- **الضيف**: الكود غير الموثوق.
- **الوسيط** (اختياري): مكوّن موثوق يجري إجراءات مميزة محددة نيابة عن الضيف بعد فحص كل طلب.

صندوق الرمل مرتبط بـ[فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/) ومتميز عنه. يقسم فصل الامتيازات برنامجك أنت إلى جزء مميز وجزء غير مميز حتى لا تستطيع علة في الكود المكشوف استخدام الامتيازات. ويحصر صندوق الرمل كودًا، كثيرًا ما يكون لغيرك، في صندوق بحدود صريحة. ويتحدان بشكل طبيعي: عملية العارض في Chromium ابن مفصول الامتيازات يعمل أيضًا داخل صندوق رمل لنظام التشغيل. ويعزل [الحاجز المانع](../الحاجز-المانع/) مجمّعات الموارد للمرونة، لا للأمان؛ بينما يتوقع صندوق الرمل أن يهاجم الكود الذي بداخله.

## البنية

```mermaid
flowchart LR
    subgraph Host[Pricing service: trusted]
        H[Rule executor]
    end
    subgraph Box[Sandbox: fresh per run]
        G[Seller rule]
    end
    H -- JSON input on stdin --> G
    G -- JSON result on stdout --> H
    H -. deadline, kill .-> Box
    Box -. no network, read-only fs, no secrets, CPU and memory caps .-> Limits[(Kernel enforcement)]
```

تكتب خدمة التسعير السلة JSON إلى صندوق الرمل، وتبدأ مؤقتًا، وتقرأ بضعة كيلوبايتات من المخرجات على الأكثر. لا مساحة أسماء شبكة لصندوق الرمل، ولا يرى إلا نسخة للقراءة فقط من بيئة التشغيل وسكربت المشغّل، وبيئته فارغة، ويعمل تحت حدود المعالج والذاكرة. وإن دارت القاعدة إلى الأبد، يقتل المضيف الصندوق حين تمر المهلة. وإن كانت القاعدة خبيثة، فلا تجد شيئًا يستحق السرقة ولا طريقة لإرساله إلى أي مكان.

## مثال

كود TypeScript هذا جانب المضيف. يطلق مشغّل Node.js داخل bubblewrap (أداة Linux صغيرة تبني صندوق رمل من مساحات الأسماء)، مع `prlimit` لحدود المعالج وحجم الملفات، ومهلة وقت فعلي، وسقف للمخرجات، وتحقق من النتيجة. ويفترض توزيعة Linux بـ`/usr` مدمج.

```typescript
import { spawn } from "node:child_process";

export interface Cart { lines: { sku: string; sellerId: string; quantity: number; unitPriceCents: number }[]; country: string }
export interface Adjustment { sku: string; discountCents: number; reason: string }

export class SandboxError extends Error {
  constructor(message: string, public readonly kind: "timeout" | "crash" | "output") {
    super(message);
    this.name = "SandboxError";
  }
}

const RUNNER_DIR = "/opt/rules-runner"; // contains runner.mjs, owned by root, read-only

function sandboxArgs(): string[] {
  return [
    "--cpu=2", "--fsize=1048576", "--nofile=32", "--", // prlimit: CPU seconds, max file size, open files
    "bwrap",
    "--unshare-all",               // new user, PID, network, IPC, UTS, and cgroup namespaces
    "--die-with-parent", "--new-session", "--cap-drop", "ALL",
    "--ro-bind", "/usr", "/usr",
    "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64", "--symlink", "usr/bin", "/bin",
    "--ro-bind", RUNNER_DIR, "/runner",
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp",
    "--chdir", "/tmp",
    "/usr/bin/node", "--max-old-space-size=64", "/runner/runner.mjs",
  ];
}

export async function runPricingRule(ruleSource: string, cart: Cart, timeoutMs = 1_000): Promise<Adjustment[]> {
  const child = spawn("prlimit", sandboxArgs(), {
    env: {},                         // no secrets cross the boundary
    stdio: ["pipe", "pipe", "pipe"],
  });

  const MAX_OUTPUT = 16_384;
  let stdout = "";
  let overflow = false;
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    stdout += chunk;
    if (stdout.length > MAX_OUTPUT) { overflow = true; child.kill("SIGKILL"); }
  });
  child.stderr.resume(); // drain; a real system would keep a bounded tail for diagnostics

  const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
  child.stdin.end(JSON.stringify({ ruleSource, cart }));

  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code));
  }).finally(() => clearTimeout(timer));

  if (overflow) throw new SandboxError("Rule produced too much output", "output");
  if (exitCode === null) throw new SandboxError(`Rule exceeded ${timeoutMs} ms`, "timeout");
  if (exitCode !== 0) throw new SandboxError(`Rule exited with code ${exitCode}`, "crash");
  return parseAdjustments(stdout, cart);
}

// Output from the box is untrusted input: validate shape and business limits.
function parseAdjustments(raw: string, cart: Cart): Adjustment[] {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { throw new SandboxError("Rule returned invalid JSON", "output"); }
  if (!Array.isArray(data) || data.length > cart.lines.length) throw new SandboxError("Unexpected result shape", "output");

  return data.map((item: unknown): Adjustment => {
    const a = item as Partial<Adjustment>;
    const line = cart.lines.find((l) => l.sku === a.sku);
    if (!line || typeof a.discountCents !== "number" || !Number.isInteger(a.discountCents)) {
      throw new SandboxError("Invalid adjustment", "output");
    }
    const maxDiscount = line.unitPriceCents * line.quantity;
    return {
      sku: line.sku,
      discountCents: Math.min(Math.max(0, a.discountCents), maxDiscount),
      reason: typeof a.reason === "string" ? a.reason.slice(0, 80) : "Seller promotion",
    };
  });
}
```

يعامل كود الدفع فشل صندوق الرمل بصفته «لا خصم للبائع» ويمضي، فلا تستطيع قاعدة معطوبة واحدة حجب عملية شراء:

```typescript
declare function loadRule(sellerId: string): Promise<string | undefined>;
declare const log: { warn(msg: string, data: object): void };

export async function sellerAdjustments(cart: Cart): Promise<Adjustment[]> {
  const sellers = [...new Set(cart.lines.map((l) => l.sellerId))];
  const results = await Promise.all(sellers.map(async (sellerId) => {
    const source = await loadRule(sellerId);
    if (!source) return [];
    const ownLines = { ...cart, lines: cart.lines.filter((l) => l.sellerId === sellerId) }; // each seller sees only its own items
    try {
      return await runPricingRule(source, ownLines);
    } catch (error) {
      if (error instanceof SandboxError) {
        log.warn("seller rule failed", { sellerId, kind: error.kind });
        return []; // fail safe: no discount
      }
      throw error;
    }
  }));
  return results.flat();
}
```

تضيف البنية التحتية الطبقات الخارجية. تعمل خدمة التسعير نفسها في حاوية بحد ذاكرة تفرضه مجموعات التحكم (cgroups)، فتُسقَّف كومة V8 الجامحة مرتين. وعلى منصة ذات احتياجات أشد، تستبدل bubblewrap بآلة افتراضية مصغرة مثل Firecracker أو نواة في فضاء المستخدم مثل gVisor، بكلفة بدء أعلى، وتبقي كود جانب المضيف نفسه.

## متى تستخدمه

- تشغّل كودًا كتبه العملاء، أو المستأجرون، أو العامة: الإضافات، وميزات البرمجة النصية، والدفاتر، والدوال بلا خوادم، ومهام التكامل المستمر.
- تحلل صيغًا معقدة يتحكم فيها المهاجم (الصور، والخطوط، وملفات PDF، والمستندات المكتبية، والأرشيفات)، حيث علل فساد الذاكرة في المحللات شائعة.
- تعرض محتوى غير موثوق في متصفح، مثل HTML المستخدم في iframe بسمة `sandbox`، أو أدوات الأطراف الثالثة.
- تشغّل اعتماديات أو أدوات من أطراف ثالثة لا تستطيع ضمان سلسلة توريدها تمامًا، وتستطيع حصرها في مهمة ضيقة.
- تحتاج حدود موارد صارمة لكل مستأجر حتى لا يستطيع عبء عمل مستأجر تجويع الآخرين.

## متى لا تستخدمه

- حين يكون الكود كودك أنت، وموثوقًا، ويحتاج ببساطة حقوقًا أقل. أسقط الامتيازات أو قسّم البرنامج بـ[فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/) بدلًا من بناء صندوق رمل كامل.
- حين يحتاج الضيف بشكل مشروع وصولًا واسعًا إلى بيانات حساسة. الصندوق الذي بداخله المفاتيح لا يحمي شيئًا؛ أعد التصميم حتى يجري وسيط الجزء الحساس.
- حين تكون ميزانيات الكمون لكل استدعاء أضيق من كلفة بدء صندوق الرمل ولا تستطيع تجميع صناديق الرمل أو إعادة استخدامها بأمان.
- بديلًا عن ترقيع كودك أنت ومراجعته. يحد صندوق الرمل الضرر؛ ولا يجعل الكود المعرّض للثغرات صحيحًا.
- حين تكون آلية على مستوى اللغة مثل وحدة `vm` في Node أو مقيّم تعابير مصنوع محليًا الحد الوحيد. استخدم طبقة عزل حقيقية أو لغة قواعد صغيرة جدًا عمدًا وغير تامة تورينغيًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحتوي الاستغلالات والعلل في صندوق بلا وصول ثمين | عبء بدء، وذاكرة، واتصال لكل تنفيذ |
| يتيح لك تقديم قابلية توسيع قوية لمستخدمين غير موثوقين | بناء صندوق رمل صحيح صعب؛ وتُكتشف ثغرات الهروب بانتظام في كل طبقة |
| يفرض حدود الموارد، حاميًا المستأجرين الآخرين | تكسر القيود حالات استخدام مشروعة وتحتاج ضبطًا دقيقًا |
| يتكدس جيدًا مع طبقات أخرى للدفاع المتعمق | التصحيح داخل صندوق رمل أصعب: لا شبكة، وأدوات قليلة، وسجلات محدودة |
| واجهة المضيف الضيقة سهلة التدقيق | تعقيد تشغيلي: ميزات نواة، وصور، وبيئات تشغيل للصيانة |

التوتر المحوري بين قوة العزل والكلفة. العزل داخل العملية سريع وهش؛ والآلات الافتراضية قوية وثقيلة؛ والعمليات والحاويات بينهما. اختر الحد الذي يطابق مدى عدائية الكود المحتملة وقيمة المضيف، ثم كدّس طبقة ثانية، لأن لكل تقنية صندوق رمل تاريخًا من علل الهروب. وافترض دائمًا أن الضيف مخترق أصلًا، وصمم الواجهة حتى لا يستطيع ضيف مخترق فعل ما هو أسوأ من إعادة إجابة سيئة.

## ملاحظات التنفيذ

- **امنع افتراضيًا.** ابدأ من لا شيء (لا شبكة، ولا ملفات، ولا بيئة) وأضف فقط ما يحتاجه الضيف. وكل قدرة ممنوحة طريق هروب محتمل.
- **لا تمرر الأسرار إلى الداخل أبدًا.** لا متغيرات بيئة، ولا اعتمادات مركّبة، ولا رموز في المدخلات. وإن احتاج الضيف استدعاء واجهة برمجية، فينبغي أن يجري وسيط على جانب المضيف الاستدعاء بعد فحص الطلب.
- **احدّ كل شيء.** المعالج، والوقت الفعلي، والذاكرة، والقرص، وحجم المخرجات، وعدد العمليات، وواصفات الملفات. وصندوق الرمل بلا مهلة ناقل لحجب الخدمة.
- **عامل المخرجات بصفتها عدائية.** تحقّق من شكل النتيجة وافرض حدود الأعمال، كما تفعل `parseAdjustments`. وهرّبها عند العرض؛ انظر [ترميز المخرجات](../ترميز-المخرجات/).
- **فضّل النسخ الجديدة.** إعادة استخدام صندوق رمل عبر المستأجرين تدع مستأجرًا يترك حالة (ملفات، ومتغيرات عامة، وذواكر مؤقتة مسمومة) للتالي. وإن جمّعت للسرعة، فأعد الضبط بدقة ولا تشارك عبر المستأجرين أبدًا.
- **كدّس الآليات.** اجمع مساحات الأسماء مع مرشّحات seccomp، ومستخدم غير مميز، وأنظمة ملفات للقراءة فقط، وحدود الموارد. ويكدّس Chromium، مثلًا، عدة آليات لنظام التشغيل لكل منصة.
- **افشل بأمان.** حين يفشل صندوق الرمل أو تنتهي مهلته، اسلك المسار المحافظ (لا خصم، ولا تعرض شيئًا، وارفض الملف)، كما يوصي [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/).
- **راقب الهروب والشذوذات.** سجّل عمليات القتل، وانتهاء المهل، واستدعاءات النظام المرفوضة لكل مستأجر؛ والقفزة إما علة أو هجوم.

## استخدامات معروفة

- تعزل متصفحات الويب عمليات العارض في صناديق رمل لنظام التشغيل؛ وتصف مستندات تصميم Chromium عمليات الوسيط والهدف فيه بالتفصيل.
- تحصر سمة `sandbox` لعنصر `iframe` في HTML وسياسة أمن المحتوى محتوى الويب غير الموثوق داخل صفحة.
- يشغّل WebAssembly الوحدات في صندوق رمل آمن الذاكرة بلا وصول محيطي إلى المضيف؛ ويمنح WASI قدرات النظام صراحة.
- تشغّل Cloudflare Workers كود العملاء في عوازل V8، مكدسة مع دفاعات إضافية على مستوى العمليات.
- تشغّل AWS Lambda الدوال في آلات Firecracker الافتراضية المصغرة؛ ويوفر gVisor من Google نواة في فضاء المستخدم للحاويات.
- تمنع بيئة Deno الوصول إلى الملفات، والشبكة، والبيئة ما لم يُمنح بأعلام مثل `--allow-net`.
- تتيح `pledge` و`unveil` في OpenBSD وseccomp في Linux لبرنامج أن يعزل نفسه في صندوق رمل بعد البدء.
- أُهمل مدير الأمان في Java، المستخدم يومًا لعزل البريمجات، تمهيدًا لإزالته بموجب JEP 411، تذكيرًا بمدى صعوبة إتقان صناديق الرمل داخل اللغة.

## أنماط ذات صلة

- [فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/): يقسم برنامجك أنت حتى يعمل الجزء المكشوف دون امتيازات؛ وكثيرًا ما يُعزل الجزء غير المميز في صندوق رمل أيضًا.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): المبدأ الذي يفرضه صندوق الرمل آليًا.
- [الأمان القائم على القدرات](../الأمان-القائم-على-القدرات/): نموذج لا يستطيع فيه الكود استخدام إلا الصلاحيات التي تُسلّم إليه صراحة، وهكذا يمنح WASI وDeno الوصول.
- [الدفاع المتعمق](../الدفاع-المتعمق/): صُممت صناديق الرمل لتكون إحدى عدة طبقات.
- [الحاجز المانع](../الحاجز-المانع/): يعزل الموارد للمرونة أمام الحمل الزائد لا أمام المهاجمين.
- [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/): ما يفعله المضيف حين يفشل صندوق الرمل.
- [الإضافة](../الإضافة/): آلية توسيع ينبغي أن تعمل إضافاتها، حين تكون غير موثوقة، في صندوق رمل.
- [ترميز المخرجات](../ترميز-المخرجات/): يعالج ما يخرج من الصندوق حين يُعرض.

## المراجع وقراءات إضافية

- Ian Goldberg وDavid Wagner وRandi Thomas وEric A. Brewer، «A Secure Environment for Untrusted Helper Applications: Confining the Wily Hacker»، Proceedings of the 6th USENIX UNIX Security Symposium، 1996. <https://www.usenix.org/legacy/publications/library/proceedings/sec96/goldberg.html>
- Robert Wahbe وSteven Lucco وThomas E. Anderson وSusan L. Graham، «Efficient Software-Based Fault Isolation»، Proceedings of the 14th ACM Symposium on Operating Systems Principles (SOSP)، 1993.
- Adam Barth وCollin Jackson وCharles Reis وفريق Google Chrome، «The Security Architecture of the Chromium Browser»، تقرير تقني من Stanford، 2008. <https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- The Chromium Projects، مستند التصميم «Sandbox». <https://chromium.googlesource.com/chromium/src/+/main/docs/design/sandbox.md>
- توثيق نواة Linux، «Seccomp BPF (SECure COMPuting with filters)». <https://www.kernel.org/doc/html/latest/userspace-api/seccomp_filter.html>
- توثيق Node.js، «VM (executing JavaScript)». <https://nodejs.org/api/vm.html>
- توثيق Deno، «Security and permissions». <https://docs.deno.com/runtime/fundamentals/security/>
- Poul-Henning Kamp وRobert N. M. Watson، «Jails: Confining the omnipotent root»، Proceedings of the 2nd International System Administration and Networking Conference (SANE)، 2000.
- ويكيبيديا، «Sandbox (computer security)». <https://en.wikipedia.org/wiki/Sandbox_(computer_security)>
