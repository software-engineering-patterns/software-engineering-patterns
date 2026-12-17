---
title: التصميم المفتوح
slug: التصميم-المفتوح
category: security
kind: pattern
summary: صمّم النظام بحيث يبقى آمنًا حتى حين يعرف المهاجمون بالضبط كيف يعمل، مع إسناد الأمن فقط إلى أسرار صغيرة قابلة للاستبدال مثل المفاتيح.
aliases:
  - التصميم المفتوح
  - مبدأ كيركهوفس
  - مقولة شانون
  - لا أمن عبر الغموض
  - Open Design
  - Kerckhoffs's Principle
  - Shannon's Maxim
  - No Security Through Obscurity
tags:
  - security
  - cryptography
  - design
  - saltzer-schroeder
related:
  - إدارة-الأسرار
  - اقتصاد-الآلية
  - نمذجة-التهديدات
  - الدفاع-المتعمق
  - تجزئة-كلمات-المرور-المملّحة
  - تشفير-المظروف
  - مفتاح-واجهة-برمجة-التطبيقات
---
# التصميم المفتوح

## ملخص

يقول التصميم المفتوح إن أمن آلية ينبغي ألا يعتمد على إبقاء تصميمها سرًا. افترض أن المهاجم يملك كودك المصدري، ومواصفة بروتوكولك، ومخططات معماريتك، وتأكد أنه لا يزال لا يستطيع الدخول دون مفتاح سري، أو كلمة مرور، أو رمز. تلك الأسرار صغيرة، وسهلة الحماية، وسهلة الاستبدال حين تتسرب؛ والتصميم السري ليس شيئًا من ذلك.

## أسماء أخرى

[مبدأ كيركهوفس](https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle) (Kerckhoffs's principle)، نسبة إلى Auguste Kerckhoffs، الذي صاغه للشيفرات العسكرية عام 1883. ومقولة شانون (Shannon's maxim)، نسبة إلى إعادة صياغة Claude Shannon اللاحقة بأن العدو يعرف النظام. ويُسمى نقيضه عادةً [الأمن عبر الغموض](https://en.wikipedia.org/wiki/Security_through_obscurity).

## الغرض

وضع كل أمن النظام في أسرار صغيرة، وقابلة للفصل عن التصميم، ورخيصة التدوير، حتى لا يكلف كشف التصميم شيئًا ويستطيع الفحص العلني تقويته.

## المشكلة

تبني شركة تذاكر روابط إعادة تعيين كلمة المرور. يخترع مطور، حذر من تخزين الرموز، مخططًا: يحتوي الرابط بريد المستخدم الإلكتروني وطابع انتهاء، «مشفرين» بروتين XOR مخصص يستخدم ثابتًا مدمجًا في الكود، ثم مرمّزين بـbase64. يفك الخادم تشفير المعامل، ويفحص الطابع، ويدع المستخدم يضبط كلمة مرور جديدة. ليس للمخطط جدول قاعدة بيانات، ولا إدارة مفاتيح، ويبدو غير مقروء. ويستنتج الفريق أن أحدًا لن يكتشف الصيغة.

يكتشفها أحدهم، وبسرعة. يطلب مستخدم فضولي رابطي إعادة تعيين لعنوانين يختلفان بحرف واحد ويقارن المخرجات. ويسقط ثابت XOR في عصر واحد. الآن يستطيع أي أحد صك رابط إعادة تعيين صالح لأي حساب، بما فيه حساب المسؤول. والأسوأ أن الإصلاح ليس تدوير مفتاح: كان «المفتاح» الخوارزمية، المترجمة في كل إصدار منشور والمرئية في البنيات القديمة، وتطبيقات الجوال، وتاريخ git على حاسوب كل مطور. يتعين على الشركة إعادة تصميم الآلية، وإبطال كل رابط معلق، والتساؤل كم من الوقت كانت الصيغة معروفة.

الإخفاق ليس أن التصميم تسرب؛ فالتصاميم تتسرب دائمًا، عبر الموظفين السابقين، والثنائيات المفككة، والاعتماديات مفتوحة المصدر، والتجارب الصبورة. الإخفاق أن التصميم كان السر. وأدرج Saltzer وSchroeder التصميم المفتوح بين مبادئهما لعام 1975 لهذا السبب: من غير الواقعي إبقاء آلية سرية عن المهاجمين المحتملين الذين يستطيعون دراسة النظام، والآلية التي تعتمد على تلك السرية تفقد كل حماية لحظة فهمها.

## السياق والقوى المؤثرة

- **تتسرب التصاميم.** يُشارك الكود المصدري، وتُعكس هندسة الثنائيات، وينتقل الموظفون. وتتآكل سرية التصميم مع الوقت ولا يمكن استعادتها.
- **يجب أن تكون الأسرار قابلة للاستبدال.** حين ينكشف سر، تحتاج تغييره في دقائق. ولا تستطيع إعادة تصميم بروتوكول في دقائق.
- **تجد المراجعة الثغرات، ويراجع المهاجمون مجانًا.** لا يراجع التصميم السري إلا مؤلفوه، بينما يحلله المهاجمون المتحفزون على أي حال.
- **الغموض رخيص ويبدو حاميًا.** إعادة تسمية نقطة نهاية الإدارة أو إخفاء لافتات الإصدار لا تكلف شيئًا وتبطئ فعلًا المهاجمين غير المتمرسين.
- **النشر ليس برهانًا.** قد يظل التصميم المنشور ضعيفًا، أو مُضعفًا عمدًا، إن لم يفحصه أحد مؤهل.
- **الضغط التجاري.** يعامل البائعون أحيانًا آليات الأمن ميزات تنافسية مملوكة ويقاومون الكشف.

## الحل

افصل الآلية عن السر، ثم عاملهما بشكل مختلف:

- **الآلية علنية.** يمكن نشر الخوارزميات، والبروتوكولات، والصيغ، والكود الذي ينفذها أو افتراض أنها معروفة. فضّل الإنشاءات القياسية المحللة علنًا (AES، وSHA-256، وHMAC، وTLS، وOAuth 2.0) على أي شيء مخترع داخليًا.
- **السر صغير ومُدار.** تحمل المفاتيح، وكلمات المرور، والرموز العشوائية كل الأمن. تُولّد بـ[مولد أعداد شبه عشوائية آمن تشفيريًا](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator)، وتُخزن خارج الكود، ويُتحكم في الوصول إليها، وتكون قابلة للتدوير، عادةً عبر [إدارة الأسرار](../إدارة-الأسرار/).
- **التدوير مصمم مسبقًا.** تحمل الصيغ معرّف مفتاح فيمكن إدخال مفتاح جديد بينما لا تزال الرموز القديمة يُتحقق منها، ويمكن تقاعد مفتاح قديم.
- **اختبر تحت الكشف الكامل.** ينبغي أن يفترض [نمذجة التهديدات](../نمذجة-التهديدات/) أن المهاجم قرأ كودك. وإن نجح هجوم مع الكود وفشل فقط دونه، فالتصميم يعتمد على الغموض.

المشاركون:

- **الآلية العلنية**: الخوارزمية، أو البروتوكول، أو الكود، المفترض معرفتها للجميع.
- **المعامل السري**: المفتاح أو الرمز، الشيء الوحيد الذي يجب ألا يملكه المهاجم.
- **أمين المفاتيح**: مدير الأسرار أو خدمة إدارة المفاتيح التي تولّد السر، وتخزنه، وتدوّره، وتدققه.
- **المراجعون**: كل من يستطيع فحص الآلية، بمن فيهم الباحثون الخارجيون، وحتمًا، المهاجمون.

## البنية

```mermaid
flowchart LR
    subgraph Public["Public: design, code, format"]
        Format["Token format: random 256-bit value, stored as SHA-256 hash"]
        Code["Reset service code"]
    end
    subgraph Secret["Secret: small and rotatable"]
        Token["The random token itself, sent only to the user"]
        Keys["Signing and database keys in a secrets manager"]
    end
    Code --> Format
    Code -->|reads at runtime| Keys
    Code -->|emails once| Token
```

يمكن أن يظهر كل ما على اليسار في مدونة علنية. وكل ما على اليمين صغير، ومولّد عشوائيًا، وقابل للاستبدال. والمهاجم الذي يعرف الصيغة، والكود، ودالة التجزئة لا يزال عليه تخمين قيمة عشوائية من 256 بتًا، وهذا غير ممكن عمليًا.

## مثال

إليك آلية إعادة تعيين كلمة المرور معاد تصميمها تحت التصميم المفتوح. لا يعتمد أمنها على جهل أحد بطريقة عملها: الرمز عشوائي، ولا يخزن الخادم إلا تجزئته، وتنتهي الرموز وتُستخدم مرة واحدة، ويمكن نشر الكود دون تغيير.

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

interface ResetRecord {
  tokenHash: Buffer;      // SHA-256 of the token; the token itself is never stored
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

interface ResetStore {
  insert(record: ResetRecord): Promise<void>;
  findByHash(tokenHash: Buffer): Promise<ResetRecord | null>;
  markUsed(tokenHash: Buffer, at: Date): Promise<boolean>; // atomic: false if already used
  invalidateAllFor(userId: string): Promise<void>;
}

interface Mailer { sendResetLink(email: string, url: string): Promise<void> }
interface Users {
  findByEmail(email: string): Promise<{ id: string; email: string } | null>;
  setPassword(userId: string, newPassword: string): Promise<void>; // hashes with a slow, salted function
}

const TOKEN_BYTES = 32;                 // 256 bits of entropy
const TOKEN_TTL_MS = 30 * 60_000;

const sha256 = (value: string) => createHash("sha256").update(value).digest();

export class PasswordResetService {
  constructor(
    private readonly users: Users,
    private readonly store: ResetStore,
    private readonly mailer: Mailer,
    private readonly baseUrl: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) return; // same response either way, so the endpoint does not reveal accounts

    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    await this.store.invalidateAllFor(user.id);
    await this.store.insert({
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(this.now().getTime() + TOKEN_TTL_MS),
      usedAt: null,
    });
    await this.mailer.sendResetLink(user.email, `${this.baseUrl}/reset?token=${token}`);
  }

  async completeReset(token: string, newPassword: string): Promise<"ok" | "invalid"> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return "invalid";
    const hash = sha256(token);
    const record = await this.store.findByHash(hash);
    if (!record || !timingSafeEqual(record.tokenHash, hash)) return "invalid";
    if (record.usedAt !== null || record.expiresAt <= this.now()) return "invalid";
    if (!(await this.store.markUsed(hash, this.now()))) return "invalid"; // lost a race with another use

    await this.users.setPassword(record.userId, newPassword);
    await this.store.invalidateAllFor(record.userId);
    return "ok";
  }
}
```

الاستخدام من معالج HTTP عادي:

```typescript
declare const resets: PasswordResetService;

export async function postResetRequest(body: { email?: unknown }): Promise<{ status: number }> {
  if (typeof body.email === "string") await resets.requestReset(body.email.trim().toLowerCase());
  return { status: 202 }; // always accepted, whether or not the account exists
}

export async function postResetComplete(body: { token?: unknown; password?: unknown }): Promise<{ status: number }> {
  if (typeof body.token !== "string" || typeof body.password !== "string" || body.password.length < 12) {
    return { status: 400 };
  }
  return (await resets.completeReset(body.token, body.password)) === "ok" ? { status: 204 } : { status: 400 };
}
```

تتبّع ما يكسبه مهاجم من قراءة هذا الكود: لا شيء يساعد. يعرف أن الرموز 32 بايتًا عشوائية، وأن تجزئات SHA-256 لها فقط تُخزن، وأن الرموز تنتهي بعد 30 دقيقة وتعمل مرة واحدة. ولإعادة تعيين كلمة مرور شخص آخر، لا يزال يحتاج تخمين قيمة من 256 بتًا أو اعتراض بريد الضحية. وحتى نسخة كاملة من قاعدة البيانات لا تعطي إلا تجزئات، لا يمكن استعادة رمز قابل للاستخدام منها. وإن حدث خطأ فعلًا، كعلة تسجيل تكتب عناوين URL لإعادة التعيين إلى ملف سجل، فالاستجابة تشغيلية لا معمارية: أبطل الرموز المعلقة وأصلح السجل. ولا تتغير الآلية.

## متى تستخدمه

- أي تصميم تشفيري: التشفير، والتواقيع، وصيغ الرموز، وتخزين كلمات المرور، وتبادل المفاتيح.
- آليات المصادقة والجلسات، بما فيها روابط إعادة التعيين، والروابط السحرية، ومفاتيح الواجهات البرمجية.
- البرمجيات التي ستوزع على أناس لا تتحكم فيهم: تطبيقات الجوال، وعملاء سطح المكتب، والبرامج الثابتة، وكود المتصفح. افترض أنها ستُفكك.
- المشاريع مفتوحة المصدر والمنصات الداخلية ذات المساهمين الكثيرين، حيث لا يمكن أن يبقى التصميم سرًا.
- المشتريات: عند تقييم أمن بائع، فضّل الآليات الموثقة والمراجعة باستقلال.

## متى لا تستخدمه

- لا تقرأه «انشر كل شيء». المفاتيح، والاعتمادات، وأسماء المضيفين الداخلية، وتفاصيل الحوادث أسرار أو بيانات تشغيلية حساسة، ويقول التصميم المفتوح احمها بعناية.
- لا تستخدمه لرفض كل شكل من الغموض. إخفاء لافتات الإصدار، واستخدام مسارات إدارة غير افتراضية، أو إبقاء قواعد الكشف خاصة قد يضيف احتكاكًا طبقةً واحدة من [الدفاع المتعمق](../الدفاع-المتعمق/). والقاعدة فقط أن هذه التدابير يجب ألا تكون أبدًا ما يعتمد عليه الأمن.
- لا تعامل النشر تحققًا. التصميم العلني غير المراجع، أو الذي لا يراجعه إلا مؤلفوه، يكسب قليلًا. استخدم إنشاءات قياسية محللة على نطاق واسع بدلًا من نشر خاصتك والأمل في أن يفحصها أحد.
- كشف الاحتيال والإساءة استثناء جزئي: نشر العتبات والإشارات الدقيقة يساعد الخصوم على ضبط سلوكهم. أبقِ تفاصيل التسجيل خاصة، مع التأكد أن ضوابط الوصول الأساسية لا تعتمد عليها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يكلف كشف التصميم شيئًا | يتطلب إدارة مفاتيح حقيقية، وهذا يتطلب جهدًا |
| يُصلح الاختراق بتدوير سر، لا بإعادة التصميم | تمنح التصاميم العلنية المهاجمين سبقًا في التحليل |
| يستفيد من المراجعة الخارجية والبدائيات القياسية | يمنح النشر دون مراجعة كفؤة طمأنينة زائفة |
| يشجع أسرارًا صغيرة محددة جيدًا يمكن تدقيقها | تفقد بعض الدفاعات (قواعد الاحتيال، ومصائد العسل) قيمتها حين تُنشر |
| يعمل للبرمجيات الموزعة التي ستُعكس هندستها | يفقد البائعون ميزة مملوكة متصورة |

التوتر المحوري بين ما يعطيه الكشف للمهاجمين وما يعطيه للمدافعين. يتيح التصميم العلني للمهاجمين دراسته على مهل، لكنهم سيدرسونه على أي حال، عبر الهندسة العكسية والتجريب. وما يضيفه النشر مراجعة المدافعين والقدرة على التعافي بتدوير مفتاح. احسم ذلك بجعل الآلية علنية والسر خاصًا، وباستخدام إنشاءات هاجمها خبراء كثيرون أصلًا، وبإبقاء الغموض فقط طبقة إضافية قابلة للتخلص منها بالكاد تلاحظ فقدانها.

## ملاحظات التنفيذ

- **استخدم البدائيات القياسية.** فضّل المكتبات والإنشاءات المفحوصة على الشيفرات أو الترميزات المخصصة. فـbase64 وXOR ترميزات، لا تشفير.
- **ولّد الأسرار بشكل صحيح.** استخدم `crypto.randomBytes` أو Web Crypto API، لا `Math.random`، أو الطوابع الزمنية، أو بيانات المستخدم أبدًا.
- **خزّن أدوات التحقق، لا الأسرار.** خزّن تجزئات الرموز ومفاتيح الواجهات البرمجية، وتجزئات بطيئة مملّحة لكلمات المرور (انظر [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/) و[مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/)).
- **أصدر مفاتيحك.** ضمّن معرّف مفتاح في الرموز والنصوص المشفرة، حتى تستطيع التدوير دون توقف. ويجعل [تشفير المظروف](../تشفير-المظروف/) تدوير مفاتيح البيانات عمليًا.
- **شغّل اختبار الكشف.** في مراجعة التصميم، اسأل: «إن أصبح هذا المستودع علنيًا غدًا، ماذا سنضطر إلى تغييره؟» أي إجابة غير «لا شيء» تشير إلى سر مختبئ في التصميم.
- **تذكّر اقتصاد الآلية.** التصاميم الصغيرة أسهل نشرًا ومراجعة؛ انظر [اقتصاد الآلية](../اقتصاد-الآلية/).
- **ادعُ إلى المراجعة.** تحوّل سياسات الأمن ذات جهة اتصال للإفصاح، و[برامج مكافآت العلل](https://en.wikipedia.org/wiki/Bug_bounty_program)، الاهتمام الخارجي إلى إصلاحات.

## استخدامات معروفة

- اختارت NIST معيار التشفير المتقدم (AES) عبر مسابقة علنية، حلّل فيها المجتمع التشفيري الخوارزميات المرشحة علنًا؛ واختير SHA-3 بالطريقة نفسها.
- تُحدد بروتوكولات TLS وSSH وOAuth 2.0 في مستندات IETF علنية وتُنفذ في مكتبات مفتوحة المصدر، ويقوم أمنها على المفاتيح والاعتمادات.
- بروتوكول Signal موثق علنًا وكان موضوع تحليل أكاديمي منشور.
- أُبقي كلٌّ من [نظام خلط المحتوى](https://en.wikipedia.org/wiki/Content_Scramble_System) لأقراص DVD، وشيفرة GSM المسماة A5/1، وشيفرة [Crypto-1](https://en.wikipedia.org/wiki/Crypto-1) في بطاقات MIFARE Classic سرًا، وكُسرت كلها بعد هندستها عكسيًا، وهذه الحجة الكلاسيكية للتصميم المفتوح.
- نُشر مولد الأعداد العشوائية [Dual_EC_DRBG](https://en.wikipedia.org/wiki/Dual_EC_DRBG) ووُحّد معيارًا، ومع ذلك اشتُبه على نطاق واسع في احتوائه بابًا خلفيًا، تذكيرًا بأن التصميم المفتوح يحتاج مراجعة حقيقية متشككة.

## أنماط ذات صلة

- [إدارة الأسرار](../إدارة-الأسرار/): تحمي الأسرار الصغيرة التي يعتمد عليها التصميم المفتوح وتدوّرها.
- [اقتصاد الآلية](../اقتصاد-الآلية/): الآليات الصغيرة البسيطة أسهل نشرًا وتحققًا.
- [نمذجة التهديدات](../نمذجة-التهديدات/): ينبغي أن تفترض مهاجمًا يعرف التصميم.
- [الدفاع المتعمق](../الدفاع-المتعمق/): حيث يمكن أن يظهر الغموض طبقة إضافية، لا الوحيدة أبدًا.
- [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/): آلية علنية قياسية يقوم أمنها على كلمة المرور والأملاح لكل مستخدم.
- [تشفير المظروف](../تشفير-المظروف/): يبني المفاتيح بحيث يمكن تدويرها دون مس التصميم العلني.
- [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/): اعتماد سري يمكن أن تكون صيغته والتحقق منه علنيين.

## المراجع وقراءات إضافية

- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Auguste Kerckhoffs، «La cryptographie militaire»، *Journal des sciences militaires*، 1883. يحتفظ Fabien Petitcolas بنسخ ممسوحة ونص منسوخ. <https://www.petitcolas.net/kerckhoffs/>
- Claude E. Shannon، «Communication Theory of Secrecy Systems»، *Bell System Technical Journal*، المجلد 28، العدد 4، 1949.
- Bruce Schneier، «Secrecy, Security, and Obscurity»، *Crypto-Gram*، 15 مايو 2002. <https://www.schneier.com/crypto-gram/archives/2002/0515.html>
- James Nechvatal وآخرون، «Report on the Development of the Advanced Encryption Standard (AES)»، National Institute of Standards and Technology، 2000. <https://www.nist.gov/publications/report-development-advanced-encryption-standard-aes>
- MITRE، «CWE-656: Reliance on Security Through Obscurity». <https://cwe.mitre.org/data/definitions/656.html>
- Ross Anderson، *Security Engineering: A Guide to Building Dependable Distributed Systems*، الطبعة الثالثة، Wiley، 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Eric S. Raymond، *The Cathedral and the Bazaar*، O'Reilly، 1999.
- ويكيبيديا، «Kerckhoffs's principle». <https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle>
