---
title: المصادقة متعددة العوامل
slug: المصادقة-متعددة-العوامل
category: security
kind: pattern
summary: اشترط إثباتًا من نوعين مستقلين على الأقل من الأدلة (شيء تعرفه، أو تملكه، أو أنت هو) قبل معاملة تسجيل الدخول مصادقًا.
aliases:
  - المصادقة متعددة العوامل
  - المصادقة الثنائية
  - المصادقة التصعيدية
  - Multi-Factor Authentication
  - MFA
  - Two-Factor Authentication
  - 2FA
  - Step-Up Authentication
tags:
  - authentication
  - identity
  - account-security
related:
  - تجزئة-كلمات-المرور-المملّحة
  - تسجيل-الدخول-الموحد
  - الهوية-الموحدة
  - معمارية-انعدام-الثقة
  - الدفاع-المتعمق
  - تحديد-المعدل
  - مسار-التدقيق
  - مفتاح-واجهة-برمجة-التطبيقات
---
# المصادقة متعددة العوامل

## ملخص

تطلب المصادقة متعددة العوامل (MFA) من الشخص إثبات هويته بنوعين مستقلين أو أكثر من الأدلة: شيء يعرفه (كلمة مرور)، أو شيء يملكه (هاتف، أو مفتاح أمان)، أو شيء هو عليه (بصمة إصبع). والمهاجم الذي يسرق عاملًا واحدًا، مثل كلمة مرور من اختراق، لا يزال لا يستطيع تسجيل الدخول. وتربط أقوى الصيغ أيضًا الإثبات بالموقع الحقيقي، ما يهزم التصيد.

## أسماء أخرى

المصادقة الثنائية (2FA) حين يُستخدم عاملان بالضبط. والمصادقة التصعيدية (Step-up authentication) حين لا يُطلب عامل ثانٍ إلا للأفعال الحساسة. والتحقق بخطوتين مصطلح ذو صلة، لكن خطوتين من النوع نفسه (كلمتا مرور) ليستا متعددتي العوامل.

## الغرض

جعل الاستيلاء على الحساب يتطلب اختراق عدة أشياء مستقلة دفعة واحدة، حتى لا يكفي الإخفاق الأشيع (كلمة مرور مسروقة أو مخمنة) لانتحال مستخدم.

## المشكلة

تشغّل منصة رواتب. يسجل مسؤول كل عميل الدخول بعنوان بريد إلكتروني وكلمة مرور ويستطيع تغيير تفاصيل الحساب المصرفي لكل موظف. في يوم اثنين، يُبلغ ثلاثة مسؤولين أن الرواتب ذهبت إلى حسابات غير مألوفة. وتُظهر سجلاتك تسجيلات دخول ناجحة من بلدان جديدة باستخدام كلمات المرور الصحيحة. لم يُخترق أي من أنظمتك: أعاد المسؤولون استخدام كلمات مرور تسربت من موقع تسوق غير ذي صلة، وجرّب المهاجمون تلك الأزواج على صفحة تسجيل دخولك. وهذا [حشو الاعتمادات](https://en.wikipedia.org/wiki/Credential_stuffing)، وينجح لأن كلمة المرور سر واحد قابل للنسخ.

قواعد كلمات المرور الأفضل لا تصلح هذا. يعيد المستخدمون استخدام كلمات المرور، ويُصطادون، ويكتبونها في صفحات تسجيل دخول مزيفة. ويبطئ تحديد المعدل التخمين، لكن كلمة المرور الصحيحة من المحاولة الأولى تمر بسلاسة. تحتاج أن يعتمد تسجيل الدخول على شيء لا يملكه مهاجم لا يحمل إلا كلمة المرور.

## السياق والقوى المؤثرة

- **تتسرب كلمات المرور على نطاق واسع.** تحتوي مجاميع الاختراقات مليارات الاعتمادات، وإعادة الاستخدام شائعة. ولا تستطيع التحكم فيما يفعله المستخدمون في مواقع أخرى.
- **التصيد رخيص.** تلتقط صفحة تسجيل دخول مزيفة مقنعة كلمة مرور، وكثيرًا رمزًا لمرة واحدة أيضًا، وتمررهما في الوقت الحقيقي.
- **يكلف الاحتكاك تسجيلات الدخول.** تفقد كل خطوة إضافية بعض المستخدمين وتنشئ تذاكر دعم، خاصة طلبات الاستعادة.
- **تضيع الأجهزة.** تُستبدل الهواتف، وتُفقد مفاتيح الأمان، والاستعادة حيث تكون مخططات كثيرة للمصادقة متعددة العوامل في أضعفها.
- **تختلف العوامل في القوة.** يمكن اعتراض رموز SMS أو إعادة توجيهها بهجمات [مبادلة شريحة SIM](https://en.wikipedia.org/wiki/SIM_swap_scam). وتقاوم الرموز المولّدة بالتطبيقات ذلك لكن لا يزال يمكن اصطيادها. وتقاوم أدوات المصادقة بالمفتاح العام المربوطة بأصل الموقع التصيد.
- **لا تحمل كل الأفعال الخطر نفسه.** قراءة قسيمة راتب وتغيير التفاصيل المصرفية تستحقان مستويي ضمان مختلفين.

## الحل

عامل المصادقة جمعًا للأدلة حتى تبلغ الجلسة مستوى الضمان المطلوب. بعد العامل الأول (عادةً كلمة المرور، المفحوصة مقابل تجزئة كما في [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/))، لا يصدر الخادم جلسة كاملة. بل يصدر حالة «معلقة» قصيرة العمر ومحدودة لا يمكن استخدامها إلا لإكمال عامل ثانٍ. وفقط حين يُتحقق من عامل ثانٍ مستقل يصدر الخادم جلسة معلّمة بالعوامل المستخدمة ووقت المصادقة.

العوامل الثانية الشائعة، من الأضعف إلى الأقوى:

- **رموز SMS أو صوتية لمرة واحدة.** متاحة على نطاق واسع، لكنها عرضة للاعتراض ومبادلة الشرائح. وتصنفها NIST SP 800-63B أداة مصادقة مقيدة.
- **كلمات المرور لمرة واحدة المبنية على الوقت (TOTP).** يشتق تطبيق مصادقة رمزًا من ستة أرقام من سر مشترك والوقت الحالي، كما يعرّفه معيار RFC 6238. يعمل دون اتصال ويقاوم مبادلة الشرائح، لكن موقع تصيد يستطيع تمرير الرمز.
- **الموافقة بالإشعار.** يرسل الخادم مطالبة إلى تطبيق مسجل. مريحة، لكن يمكن إنهاك المستخدمين بالمطالبات المتكررة («إرهاق MFA»)، فأضف مطابقة الأرقام.
- **أدوات المصادقة بالمفتاح العام.** توقع مفاتيح الأمان وأدوات المصادقة المدمجة في المنصات باستخدام [WebAuthn](https://en.wikipedia.org/wiki/WebAuthn) (FIDO2، بما فيها مفاتيح المرور) تحدي الخادم بمفتاح خاص محصور بأصل الموقع. ويتلقى نطاق التصيد توقيعًا لا يستطيع استخدامه، ما يجعلها مقاومة للتصيد.

المشاركون:

- **المستخدم وأدوات المصادقة**: الشخص مع الأجهزة أو الأسرار التي تنتج الأدلة.
- **المتحقق**: خدمة تسجيل الدخول التي تفحص كل عامل وتتتبع أيها استُوفي.
- **خدمة التسجيل**: تسجل أدوات المصادقة وتولّد رموز الاستعادة، خلف مصادقة طازجة.
- **مُصدر الجلسات**: يصدر جلسات تسجل طرق المصادقة ووقتها، حتى يستطيع الكود التالي اشتراط التصعيد.
- **عملية الاستعادة**: المسار للمستخدمين الذين يفقدون عاملًا، ويجب أن يكون على الأقل بقوة العوامل التي يتجاوزها.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Anonymous
    Anonymous --> PasswordVerified: correct password
    Anonymous --> Anonymous: wrong password (rate limited)
    PasswordVerified --> Authenticated: valid second factor
    PasswordVerified --> Anonymous: timeout or too many failures
    Authenticated --> StepUpRequired: sensitive action, auth too old
    StepUpRequired --> Authenticated: fresh second factor
```

يبدأ المستخدم مجهولًا. تنقله كلمة مرور صحيحة إلى حالة وسيطة لا تمنح شيئًا سوى حق تقديم عامل ثانٍ، وتنتهي تلك الحالة في دقائق. وينتج عامل ثانٍ صالح جلسة كاملة تسجل أي العوامل استُخدمت ومتى. ولاحقًا، تفحص عملية حساسة مثل تغيير التفاصيل المصرفية مدى طزاجة المصادقة، وإن كانت قديمة جدًا، ترسل المستخدم عبر تصعيد يطلب عاملًا مجددًا.

## مثال

ينفذ هذا المثال TOTP عاملًا ثانيًا بمكوّنات Node.js المدمجة. يشتق الرموز حسب RFC 6238، ويقبل خطوة زمنية واحدة من انجراف الساعة في أي اتجاه، ويرفض قبول الرمز نفسه مرتين، كما يوصي RFC 6238.

```typescript
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const STEP_SECONDS = 30;
const DIGITS = 6;

function hotp(secret: Buffer, counter: bigint): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return (binary % 10 ** DIGITS).toString().padStart(DIGITS, "0");
}

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export interface TotpEnrollment {
  secret: Buffer;     // store encrypted at rest
  lastUsedStep: bigint;
}

export function enrollTotp(issuer: string, account: string) {
  const secret = randomBytes(20);
  const label = encodeURIComponent(`${issuer}:${account}`);
  const uri = `otpauth://totp/${label}?secret=${base32(secret)}&issuer=${encodeURIComponent(issuer)}`;
  return { enrollment: { secret, lastUsedStep: -1n } satisfies TotpEnrollment, provisioningUri: uri };
}

export function verifyTotp(enrollment: TotpEnrollment, code: string, nowMs = Date.now()): bigint | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = BigInt(Math.floor(nowMs / 1000 / STEP_SECONDS));
  for (const drift of [0n, -1n, 1n]) {
    const step = current + drift;
    if (step <= enrollment.lastUsedStep) continue; // replay protection
    const expected = Buffer.from(hotp(enrollment.secret, step));
    if (timingSafeEqual(expected, Buffer.from(code))) return step;
  }
  return null;
}
```

يبقي تدفق تسجيل الدخول خطوة كلمة المرور وخطوة العامل الثاني منفصلتين، ويحد المحاولات على الحالة المعلقة، ويسجل كيف صودقت الجلسة حتى تستطيع العمليات الحساسة طلب عامل ثانٍ حديث.

```typescript
interface PendingLogin { userId: string; expiresAt: number; attempts: number }
interface Session { userId: string; methods: ("pwd" | "otp")[]; authTime: number }

declare const users: {
  verifyPassword(email: string, password: string): Promise<string | null>;
  totpFor(userId: string): Promise<TotpEnrollment | null>;
  saveLastUsedStep(userId: string, step: bigint): Promise<void>;
};
declare const pending: Map<string, PendingLogin>;
declare const audit: (event: string, userId: string) => void;

const PENDING_TTL_MS = 5 * 60_000;
const MAX_OTP_ATTEMPTS = 5;
const STEP_UP_MAX_AGE_MS = 10 * 60_000;

export async function startLogin(email: string, password: string) {
  const userId = await users.verifyPassword(email, password);
  if (!userId) return { ok: false as const };
  const loginId = randomBytes(16).toString("base64url");
  pending.set(loginId, { userId, expiresAt: Date.now() + PENDING_TTL_MS, attempts: 0 });
  return { ok: true as const, loginId, next: "totp" as const };
}

export async function completeLogin(loginId: string, code: string): Promise<Session | null> {
  const state = pending.get(loginId);
  if (!state || state.expiresAt < Date.now()) return null;
  if (++state.attempts > MAX_OTP_ATTEMPTS) {
    pending.delete(loginId);
    audit("mfa.locked", state.userId);
    return null;
  }
  const enrollment = await users.totpFor(state.userId);
  const step = enrollment ? verifyTotp(enrollment, code) : null;
  if (step === null) return null;

  await users.saveLastUsedStep(state.userId, step);
  pending.delete(loginId);
  audit("mfa.success", state.userId);
  return { userId: state.userId, methods: ["pwd", "otp"], authTime: Date.now() };
}

export function requireRecentMfa(session: Session): void {
  const fresh = Date.now() - session.authTime <= STEP_UP_MAX_AGE_MS;
  if (!session.methods.includes("otp") || !fresh) {
    throw new Error("step_up_required"); // client re-prompts for a code
  }
}

// Usage: changing payout details requires a recent second factor.
export async function updateBankAccount(session: Session, iban: string) {
  requireRecentMfa(session);
  // ...persist the new IBAN and notify the user through a separate channel
}
```

لاحظ ما لا تفعله الحالة المعلقة: ليست جلسة، ولا تستطيع قراءة البيانات، وتموت بعد خمس دقائق أو خمسة رموز خاطئة. ويوقف حفظ `lastUsedStep` مهاجمًا يختلس النظر إلى رمز من إعادة استخدامه ضمن نافذة الثلاثين ثانية نفسها. ولمقاومة التصيد، تضيف WebAuthn بجانب TOTP؛ ويتحقق جانبه الخادمي من التواقيع على تحدٍّ والأصل، وهذا أفضل بمكتبة مصانة لا يدويًا.

## متى تستخدمه

- لأي حساب يستطيع نقل الأموال، أو تغيير المدفوعات، أو قراءة بيانات شخصية حساسة، أو إدارة حسابات أخرى.
- لوصول القوى العاملة إلى البريد، والتحكم في المصدر، ووحدات تحكم السحابة، وVPN، وأنظمة الإنتاج.
- لتطبيقات المستهلكين حيث حشو الاعتمادات خطر معروف، مقدمة على الأقل خيارًا ومشجعة بحوافز.
- مصادقةً تصعيدية قبل الأفعال عالية الخطر مثل تغيير كلمات المرور، أو إضافة مستفيدين، أو تصدير البيانات.
- حين تتطلبها أطر الامتثال، مثل PCI DSS للوصول الإداري إلى بيئات بيانات حاملي البطاقات.

## متى لا تستخدمه

- لاستدعاءات آلة إلى آلة. لا تستطيع البرامج حمل هاتف؛ استخدم [TLS المتبادل](../tls-المتبادل/)، أو هوية أعباء العمل، أو [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/) محصورة بدلًا من ذلك.
- حين تفوّض تسجيل الدخول أصلًا إلى مزود هوية عبر [تسجيل الدخول الموحد](../تسجيل-الدخول-الموحد/) أو [الهوية الموحدة](../الهوية-الموحدة/). افرض المصادقة متعددة العوامل عند المزود بدلًا من إضافة مطالبة ثانية منفصلة في كل تطبيق.
- عند كل طلب في جلسة مصادقة بقوة أصلًا. فالمطالبات المتكررة تدرّب المستخدمين على الموافقة دون تفكير.
- مصادقةً متعددة العوامل بـSMS فقط للحسابات عالية القيمة، حيث تجعلها مبادلة الشرائح والاعتراض ضعيفة جدًا. قدّم عوامل قائمة على التطبيقات أو مقاومة للتصيد بدلًا من ذلك.
- قبل أن تملك عملية استعادة سليمة. المصادقة متعددة العوامل بتجاوز ضعيف «أرسل لي رابط إعادة تعيين بالبريد» مسرحية في معظمها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لم تعد كلمات المرور المسروقة أو المعاد استخدامها وحدها تستولي على الحسابات | احتكاك إضافي عند تسجيل الدخول والتسجيل، بتسرب قابل للقياس |
| تهزم العوامل المقاومة للتصيد هجمات التمرير في الوقت الحقيقي | تصبح استعادة الحساب أصعب وتصبح هدف الهجوم الجديد |
| يتيح التصعيد مطابقة الضمان مع الخطر لكل فعل | أجزاء متحركة أكثر: التسجيل، وإدارة الأجهزة، والرموز الاحتياطية |
| معترف به على نطاق واسع لدى المنظِّمين، وشركات التأمين، والعملاء | لعوامل SMS والإشعارات نقاط ضعف معروفة قد لا يقدّرها المستخدمون |
| تصبح طريقة المصادقة ووقتها حقائق جلسة قابلة للتدقيق | ترتفع كلفة الدعم مع الأجهزة المفقودة والمستخدمين المقفلين |

التوتر المحوري بين الضمان وقابلية الاستخدام، ويظهر أحدّ ما يظهر في الاستعادة. يحتاج كل عامل يمكن أن يفقده المستخدم طريق عودة، وأيًّا كان ذلك الطريق يصبح القوة الفعلية للمخطط كله. فتعني المصادقة متعددة العوامل القوية تصميم تسجيل أدوات مصادقة متعددة، ورموز استعادة أحادية الاستخدام مخزنة بـ[تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/)، وبديلًا احتياطيًا يتحقق منه بشر للباقي، مع إبقاء المسار اليومي قصيرًا بما يكفي حتى لا يبحث الناس عن طرق للالتفاف عليه.

## ملاحظات التنفيذ

- **حدّ معدل العاملين كليهما.** للرموز من ستة أرقام مليون قيمة فقط. حدّ المحاولات لكل تسجيل دخول معلق ولكل حساب، وطبّق [تحديد المعدل](../تحديد-المعدل/) عند الطرف.
- **فضّل العوامل المقاومة للتصيد.** قدّم مفاتيح أمان WebAuthn ومفاتيح المرور أولًا، وTOTP ثانيًا، وSMS بديلًا احتياطيًا فقط.
- **احمِ أسرار TOTP.** إنها أسرار مشتركة، فشفّرها في حالة السكون، مثلًا بـ[تشفير المظروف](../تشفير-المظروف/)، ولا تعرضها مجددًا بعد التسجيل أبدًا.
- **اشترط إعادة المصادقة لتغيير العوامل.** إضافة أداة مصادقة أو إزالتها فعل حساس بذاته يحتاج عاملًا ثانيًا طازجًا وإشعارًا للمستخدم.
- **استخدم مطابقة الأرقام للإشعارات.** اجعل المستخدم يكتب الرقم المعروض على شاشة تسجيل الدخول في التطبيق، ما يهزم الموافقة العمياء.
- **سجّل الطرق.** ضع طرق المصادقة ووقتها في الجلسة (يستخدم OpenID Connect مطالبتي `amr` و`auth_time`) حتى تستطيع الخدمات فرض التصعيد.
- **اختبر بساعة قابلة للحقن.** يعتمد TOTP على الوقت، فمرر `nowMs` في الاختبارات بدلًا من النوم عبر خطوات الثلاثين ثانية.
- **سجّل كل حدث عامل** في [مسار التدقيق](../مسار-التدقيق/): التسجيلات، والإزالات، والإخفاقات، والإقفالات.

## استخدامات معروفة

- تدعم حسابات Google وMicrosoft وApple وGitHub تطبيقات TOTP، ومفاتيح الأمان، ومفاتيح المرور عوامل ثانية.
- اشترطت GitHub المصادقة الثنائية للمساهمين الذين ينشرون كودًا على المنصة، مطبقة إياها بدءًا من 2023.
- تقدم مزودات الهوية مثل Microsoft Entra ID وOkta وAuth0 سياسات وصول مشروط تشترط المصادقة متعددة العوامل بناءً على الخطر والمورد.
- تتيح AWS للمسؤولين اشتراط المصادقة متعددة العوامل لتسجيل الدخول إلى وحدة التحكم ولأفعال واجهات برمجية محددة عبر شروط السياسات.

## أنماط ذات صلة

- [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/): تحمي العامل الأول في حالة السكون؛ وتحمي المصادقة متعددة العوامل من سرقته أثناء الاستخدام.
- [تسجيل الدخول الموحد](../تسجيل-الدخول-الموحد/): يمركز تسجيل الدخول فتُفرض المصادقة متعددة العوامل مرة، عند مزود الهوية.
- [الهوية الموحدة](../الهوية-الموحدة/): تفوّض المصادقة، بما فيها متعددة العوامل، إلى مزود خارجي موثوق.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): تتطلب مصادقة قوية مُقيّمة باستمرار لكل وصول.
- [الدفاع المتعمق](../الدفاع-المتعمق/): المصادقة متعددة العوامل طبقة واحدة؛ ولا تحل محل المراقبة، أو حدود المعدل، أو أقل الامتيازات.
- [تحديد المعدل](../تحديد-المعدل/): يحد التخمين ضد الرموز القصيرة لمرة واحدة.
- [مسار التدقيق](../مسار-التدقيق/): يسجل أحداث التسجيل والمصادقة للتحقيق.
- [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/): النظير في اعتمادات الآلات، الذي لا يستطيع استخدام العوامل البشرية.

## المراجع وقراءات إضافية

- National Institute of Standards and Technology، *Digital Identity Guidelines: Authentication and Authenticator Management*، NIST SP 800-63B-4، 2025. <https://doi.org/10.6028/NIST.SP.800-63B-4>
- National Institute of Standards and Technology، *Digital Identity Guidelines: Authentication and Lifecycle Management*، NIST SP 800-63B، 2017. <https://pages.nist.gov/800-63-3/sp800-63b.html>
- OWASP Cheat Sheet Series، «Multifactor Authentication Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html>
- OWASP Cheat Sheet Series، «Authentication Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>
- D. M'Raihi وS. Machani وM. Pei وJ. Rydell، «TOTP: Time-Based One-Time Password Algorithm»، RFC 6238، IETF، 2011. <https://www.rfc-editor.org/rfc/rfc6238>
- D. M'Raihi وM. Bellare وF. Hoornaert وD. Naccache وO. Ranen، «HOTP: An HMAC-Based One-Time Password Algorithm»، RFC 4226، IETF، 2005. <https://www.rfc-editor.org/rfc/rfc4226>
- W3C، «Web Authentication: An API for accessing Public Key Credentials, Level 2»، W3C Recommendation، 2021. <https://www.w3.org/TR/webauthn-2/>
- CISA، «Implementing Phishing-Resistant MFA»، صحيفة وقائع، 2022. <https://www.cisa.gov/sites/default/files/publications/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf>
- ويكيبيديا، «Multi-factor authentication». <https://en.wikipedia.org/wiki/Multi-factor_authentication>
