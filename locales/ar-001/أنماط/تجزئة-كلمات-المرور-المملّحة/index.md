---
title: تجزئة كلمات المرور المملّحة
slug: تجزئة-كلمات-المرور-المملّحة
category: security
kind: pattern
summary: خزّن كلمات المرور ناتجَ دالة تجزئة بطيئة وكثيفة الذاكرة محسوبة على كلمة المرور مع ملح عشوائي فريد، لا نصًا صريحًا أو نصًا مشفرًا قابلًا للعكس أبدًا.
aliases:
  - تجزئة كلمات المرور المملّحة
  - تجزئة كلمات المرور
  - تجزئة كلمات المرور التكيفية
  - تخزين كلمات المرور
  - Salted Password Hashing
  - Password Hashing
  - Adaptive Password Hashing
  - Password Storage
tags:
  - authentication
  - cryptography
  - credentials
related:
  - المصادقة-متعددة-العوامل
  - مفتاح-واجهة-برمجة-التطبيقات
  - إدارة-الأسرار
  - تشفير-المظروف
  - الدفاع-المتعمق
  - تحديد-المعدل
  - آمن-افتراضيًا
---
# تجزئة كلمات المرور المملّحة

## ملخص

لا تخزن كلمة مرور المستخدم أبدًا. خزّن قيمة مشتقة منها بدالة أحادية الاتجاه بطيئة عمدًا ومملّحة (Argon2id، أو scrypt، أو bcrypt، أو PBKDF2)، مع الملح ومعاملات الكلفة. وعند تسجيل الدخول، أعد حساب الدالة على كلمة المرور المقدمة وقارن. وإن تسربت قاعدة البيانات، لا يحصل المهاجمون على كلمات مرور مباشرة ويجب أن ينفقوا وقت حوسبة حقيقيًا على كل تخمين لكل حساب منفصلًا.

## أسماء أخرى

تجزئة كلمات المرور (Password hashing)، وتجزئة كلمات المرور التكيفية، وتخزين كلمات المرور. وكثيرًا ما تُسمى الدوال المعنية دوال تجزئة كلمات المرور أو [دوال اشتقاق المفاتيح](https://en.wikipedia.org/wiki/Key_derivation_function) المبنية على كلمات المرور (KDFs).

## الغرض

جعل قاعدة بيانات اعتمادات مسروقة عديمة الفائدة قدر الإمكان: لا نص صريح لقراءته، ولا عمل مشترك يستطيع مهاجم إعادة استخدامه عبر المستخدمين، وكلفة لكل تخمين عالية بما يكفي حتى لا تسقط إلا كلمات المرور الضعيفة، وببطء.

## المشكلة

لمنصة حجوزاتك 4 ملايين حساب عميل. تنكشف نسخة احتياطية لجدول `users` عرضًا في حاوية تخزين عامة. ما يحدث بعد ذلك يعتمد كليًا على عمود واحد.

إن حمل نصًا صريحًا، فكل حساب مخترق فورًا، ومعه كل موقع آخر أعاد فيه أولئك العملاء استخدام كلمة المرور. وإن حمل كلمات مرور مشفرة بمفتاح يقع في مستودع الضبط نفسه، فالنتيجة نفسها بعد خطوة إضافية. وإن حمل تجزئات SHA-256 غير مملّحة، يبحث عنها المهاجمون في [جداول قوس قزح](https://en.wikipedia.org/wiki/Rainbow_table) المحسوبة مسبقًا ويكسرون الشائعة منها في دقائق؛ والأسوأ أن كل مستخدم بـ`Summer2024!` له التجزئة نفسها، فكسر واحدة يكسر الآلاف. وحتى مع ملح، صُممت SHA-256 لتكون سريعة، ويحسب معالج رسوميات حديث واحد مليارات تجزئات SHA-256 في الثانية، فتمر جولة قاموس [بالقوة الغاشمة](https://en.wikipedia.org/wiki/Brute-force_attack) عبر حصة كبيرة من كلمات المرور التي يختارها البشر خلال ليلة.

المشكلة أن كلمات المرور أسرار منخفضة العشوائية يختارها الناس. ولا يمكن أن يعتمد الدفاع على صعوبة تخمين السر؛ بل يجب أن يجعل كل تخمين مكلفًا ويضمن ألا يساعد أي تخمين في أكثر من حساب واحد.

## السياق والقوى المؤثرة

- **تحدث الاختراقات.** حقن SQL، والنسخ الاحتياطية المسربة، ووصول المطّلعين، والنسخ المتماثلة المضبوطة خطأً كلها تكشف الجداول. خطط لأن يكون عمود التجزئة عامًا يومًا ما.
- **كلمات المرور البشرية قابلة للتخمين.** تغطي القواميس، وقوائم كلمات المرور المسربة، وقواعد التحوير معظم ما يختاره الناس.
- **للمهاجمين عتاد متوازٍ.** تجعل معالجات الرسوميات والرقاقات المخصصة دوال التجزئة الرخيصة السريعة تافهة الهجوم على نطاق واسع.
- **يجب أن يبقى تسجيل الدخول سريعًا بما يكفي.** يشغّل كل تسجيل دخول التجزئة مرة. ربع ثانية مقبول؛ وعشر ثوانٍ ليست كذلك، والتجزئة المكلفة على نقطة نهاية غير مصادقة سطح لحجب الخدمة.
- **يصبح العتاد أسرع كل عام.** الكلفة التي كانت كافية في 2015 ضعيفة اليوم، فيجب أن تكون المعاملات قابلة للتعديل دون فرض إعادة تعيين كلمات المرور.
- **التشفير قابل للعكس.** أي شيء يمكن فك تشفيره يمكن أن يفك تشفيره من يسرق المفتاح مع البيانات.

## الحل

جزّئ كل كلمة مرور بدالة تجزئة كلمات مرور مخصصة، باستخدام ملح عشوائي جديد لكل كلمة مرور، وخزّن النتيجة بصيغة ذاتية الوصف.

- **الملح.** [الملح](https://en.wikipedia.org/wiki/Salt_(cryptography)) قيمة عشوائية (16 بايتًا وفيرة) تُولّد لكل كلمة مرور وتُخزن بجانب التجزئة. ليس سرًا. ومهمته جعل كلمات المرور المتطابقة تنتج تجزئات مختلفة وجعل الجداول المحسوبة مسبقًا بلا فائدة، فيجب أن يهاجم المهاجمون كل حساب بمفرده.
- **دالة بطيئة كثيفة الذاكرة.** استخدم Argon2id (RFC 9106) حيث يتاح، وscrypt (RFC 7914) بديلًا قويًا، وbcrypt للتوافق القديم، أو PBKDF2 (RFC 8018) بعدد تكرارات عالٍ حيث لا يُسمح إلا بالبدائيات المعتمدة وفق FIPS. تأخذ هذه الدوال عامل عمل قابلًا للضبط، وتتطلب Argon2id وscrypt أيضًا مقدار ذاكرة قابلًا للضبط، ما يثلم هجمات معالجات الرسوميات والدوائر المتكاملة الخاصة.
- **التخزين ذاتي الوصف.** خزّن الخوارزمية، والمعاملات، والملح، والتجزئة معًا في سلسلة واحدة، مثلًا بصيغة سلسلة PHC (`$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`). يتيح لك هذا رفع المعاملات لاحقًا ومواصلة التحقق من التجزئات القديمة.
- **أعد التجزئة عند تسجيل الدخول.** حين يسجل مستخدم الدخول بنجاح بتجزئة تستخدم معاملات قديمة، لديك النص الصريح في الذاكرة للحظة؛ احسب تجزئة جديدة بالمعاملات الحالية وخزّنها.
- **فلفل اختياري.** [الفلفل](https://en.wikipedia.org/wiki/Pepper_(cryptography)) مفتاح سري، يُحفظ خارج قاعدة البيانات (في مدير أسرار أو وحدة أمن عتادية)، يُطبق بـHMAC قبل التجزئة أو بعدها. فلا يعطي تسرب قاعدة البيانات وحدها شيئًا قابلًا للكسر.

المشاركون **مُجزّئ كلمات المرور** (الدالة ومعاملاتها)، و**مخزن الاعتمادات** (صف واحد لكل مستخدم بالتجزئة المرمّزة)، و**المتحقق** (كود تسجيل الدخول الذي يعيد الحساب ويقارن بزمن ثابت)، و**السياسة** (المعاملات المستهدفة الحالية وقاعدة إعادة التجزئة).

## البنية

```mermaid
flowchart LR
    subgraph Registration
        P1[password] --> H1[scrypt or Argon2id]
        S1[random 16-byte salt] --> H1
        H1 --> E1["$scrypt$ln=17,r=8,p=1$salt$hash"]
        E1 --> DB[(users.password_hash)]
    end
    subgraph Login
        P2[submitted password] --> H2[same function, stored salt and params]
        DB --> H2
        H2 --> C{constant-time equal?}
        C -->|yes, params outdated| R[rehash with current params]
        C -->|yes| OK[authenticated]
        C -->|no| NO[reject]
    end
```

عند التسجيل، ينتج ملح جديد والمعاملات الحالية تجزئة، وتذهب السلسلة المرمّزة إلى قاعدة البيانات. وعند تسجيل الدخول، يحلل المتحقق السلسلة المخزنة، ويعيد تشغيل الدالة نفسها بالملح والمعاملات المخزنة على كلمة المرور المقدمة، ويقارن المخرجات بزمن ثابت. وإن نجح التطابق وكانت المعاملات المخزنة دون السياسة الحالية، يرقّي التجزئة في الحال.

## مثال

يشحن Node.js دالة scrypt في `node:crypto`، فلا يحتاج هذا المثال اعتماديات. يتبع إرشاد scrypt في ورقة غش تخزين كلمات المرور من OWASP (N = 2^17، r = 8، p = 1)، الذي يحتاج نحو 128 ميبيبايت من الذاكرة لكل تجزئة، فيرفع `maxmem` فوق الافتراضي.

```typescript
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

interface ScryptParams { logN: number; r: number; p: number }

const CURRENT: ScryptParams = { logN: 17, r: 8, p: 1 };
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  const options: ScryptOptions = {
    N: 2 ** params.logN,
    r: params.r,
    p: params.p,
    maxmem: 256 * 1024 * 1024, // must exceed 128 * N * r bytes
  };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

function encode(params: ScryptParams, salt: Buffer, hash: Buffer): string {
  return `$scrypt$ln=${params.logN},r=${params.r},p=${params.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function decode(stored: string): { params: ScryptParams; salt: Buffer; hash: Buffer } | null {
  const m = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
  if (!m) return null;
  return {
    params: { logN: Number(m[1]), r: Number(m[2]), p: Number(m[3]) },
    salt: Buffer.from(m[4], "base64"),
    hash: Buffer.from(m[5], "base64"),
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  return encode(CURRENT, salt, await derive(password, salt, CURRENT));
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<{ valid: boolean; upgradedHash?: string }> {
  const parsed = decode(stored);
  if (!parsed) return { valid: false };
  const candidate = await derive(password, parsed.salt, parsed.params);
  const valid = candidate.length === parsed.hash.length && timingSafeEqual(candidate, parsed.hash);
  if (!valid) return { valid: false };

  const outdated =
    parsed.params.logN < CURRENT.logN || parsed.params.r !== CURRENT.r || parsed.params.p !== CURRENT.p;
  return outdated ? { valid: true, upgradedHash: await hashPassword(password) } : { valid: true };
}
```

تستخدمه خدمة تسجيل الدخول هكذا. لاحظ التحقق الوهمي حين يكون البريد الإلكتروني غير معروف، حتى لا يكشف توقيت الاستجابة أي العناوين لها حسابات، وحد الطول، الذي يحد العمل الذي يستطيع مهاجم فرضه لكل طلب.

```typescript
interface UserRow { id: string; email: string; passwordHash: string }

declare const db: {
  findUserByEmail(email: string): Promise<UserRow | undefined>;
  updatePasswordHash(userId: string, hash: string): Promise<void>;
};

const MAX_PASSWORD_LENGTH = 256;
const DUMMY_HASH = await hashPassword(randomBytes(16).toString("hex"));

export async function register(email: string, password: string): Promise<string> {
  if (password.length < 12 || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("Password must be 12 to 256 characters");
  }
  return hashPassword(password); // persist this string, never the password
}

export async function login(email: string, password: string): Promise<string | null> {
  if (password.length > MAX_PASSWORD_LENGTH) return null;
  const user = await db.findUserByEmail(email.trim().toLowerCase());
  const result = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !result.valid) return null;

  if (result.upgradedHash) await db.updatePasswordHash(user.id, result.upgradedHash);
  return user.id;
}
```

ثلاثة خيارات هنا متعمدة. تُطبّع كلمة المرور بيونيكود قبل التجزئة فتتجزأ كلمة المرور نفسها المكتوبة على لوحات مفاتيح مختلفة تجزئة متطابقة. وتستخدم المقارنة `timingSafeEqual` بعد فحص الطول، لأن تلك الدالة ترمي استثناءً عند الأطوال غير المتساوية. وتعيد `verifyPassword` تجزئة مرقّاة بدلًا من كتابتها، مبقية وحدة التجزئة خالية من شؤون قاعدة البيانات وسهلة الاختبار.

## متى تستخدمه

- في أي وقت يخزن نظامك سرًا اختاره إنسان أو حفظه: كلمات مرور الحسابات، وأرقام التعريف الشخصية المستخدمة كلمات مرور، وعبارات المرور.
- لرموز الاستعادة والرموز الاحتياطية لـ[المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/)، القصيرة بما يكفي لتستحق الحماية بالطريقة نفسها.
- عند الترحيل بعيدًا عن مخطط قديم (MD5 أو SHA-1 غير مملّحة، أو تشفير قابل للعكس)، صيغةً مستهدفة.
- حين يجب أن تشتق مفتاح تشفير من عبارة مرور، باستخدام الدوال نفسها دالةَ اشتقاق مفاتيح.

## متى لا تستخدمه

- للاعتمادات العشوائية عالية العشوائية مثل [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/) أو رموز الجلسات. تكفي SHA-256 واحدة لأنها لا يمكن تخمينها، ولن تفعل التجزئة البطيئة سوى إضافة كمون إلى كل طلب.
- حين تحتاج القيمة الأصلية مجددًا، مثل كلمة مرور قاعدة بيانات يجب أن تقدمها خدمتك لخادم. تلك مهمة [إدارة الأسرار](../إدارة-الأسرار/) أو [تشفير المظروف](../تشفير-المظروف/)، لا التجزئة.
- حين تستطيع تجنب تخزين كلمات المرور كليًا بتفويض تسجيل الدخول إلى مزود هوية عبر تسجيل الدخول الموحد، أو باستخدام مفاتيح المرور. أكثر قاعدة بيانات كلمات مرور أمانًا هي التي لا تملكها.
- لسلامة البيانات العامة أو المجاميع الاختبارية، حيث التجزئات السريعة مثل SHA-256 الأداة الصحيحة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يكشف جدول مسرب كلمات مرور مباشرة | يكلف كل تسجيل دخول عشرات إلى مئات أجزاء الثانية من المعالج وذاكرة حقيقية |
| تفرض الأملاح هجمات لكل حساب وتهزم جداول قوس قزح | قد تُساء التجزئة المكلفة على نقطة نهاية عامة لحجب الخدمة |
| تواكب الكلفة القابلة للضبط العتاد عبر إعادة التجزئة عند الدخول | لا تزال كلمات المرور الضعيفة تسقط أمام التخمين الموجه، لكن أبطأ |
| تتيح الصيغة ذاتية الوصف ترحيل الخوارزميات تدريجيًا | يحتفظ المستخدمون الذين لا يسجلون الدخول أبدًا بتجزئات قديمة أضعف حتى إعادة تعيين إجبارية |
| مفهومة جيدًا، بدعم مكتبات ناضج في كل لغة | يحتاج اختيار المعاملات قياس أداء على عتاد إنتاجك |

التوتر المحوري بين الكلفة التي تفرضها على المهاجمين والكلفة التي تدفعها عند كل تسجيل دخول مشروع. تشتري الأمان بوقت المعالج والذاكرة، وتشتريه على الخوادم التي يجب أيضًا أن تبقى مستجيبة تحت الحمل. والحل المعتاد قياس أداء عتادك، واختيار أعلى المعاملات التي تبقي تحققًا واحدًا تحت نحو ربع ثانية، وحماية نقطة نهاية تسجيل الدخول بـ[تحديد المعدل](../تحديد-المعدل/)، ومراجعة الأرقام كل عام أو عامين.

## ملاحظات التنفيذ

- **استخدم مكتبة أو المنصة.** لا تخترع إنشاءً مثل `sha256(salt + password)` مكررًا بضع مرات. استخدم Argon2id، أو scrypt، أو bcrypt، أو PBKDF2 من تنفيذ مصان.
- **اعرف حدود bcrypt.** لا تستخدم bcrypt إلا أول 72 بايتًا من المدخل. فإما حدّ كلمات المرور بـ72 بايتًا أو اجزئها مسبقًا بعناية (HMAC بفلفل، مرمّزة بـbase64)، لأن التجزئات المسبقة الثنائية الخام قد تحتوي بايتات صفرية تقتطعها بعض التنفيذات.
- **رقِّ التجزئات القديمة دون انتظار.** غلّف التجزئات القديمة: خزّن `scrypt(md5_hash)` لكل مستخدم الآن، وعلّم الصف مغلّفًا، واستبدله بتجزئة مباشرة عند تسجيل الدخول التالي. هذا يغلق الانكشاف فورًا.
- **أبقِ الفلفل خارج قاعدة البيانات.** إن استخدمت واحدًا، فأبقه في مدير أسرار أو وحدة أمن عتادية وخطط لكيفية تدويره، لأن التدوير يحتاج إما إعادة تعيين أو فلفلًا مُصدّرًا.
- **جزّئ خارج حلقة الأحداث.** في Node.js تعمل `scrypt` غير المتزامنة على مجمّع خيوط libuv؛ اضبط حجم المجمّع (`UV_THREADPOOL_SIZE`) لتسجيلات الدخول المتزامنة.
- **لا تسجّل كلمات المرور أبدًا.** أزلها من سجلات الطلبات، وتقارير الأخطاء، والتحليلات، بما فيها المحاولات الفاشلة، التي كثيرًا ما تحتوي كلمة مرور مكتوبة في حقل اسم المستخدم.
- **افحص مقابل كلمات المرور المخترقة.** توصي NIST SP 800-63B برفض كلمات المرور الموجودة في مجاميع الاختراقات المعروفة عند التسجيل والتغيير.
- **اختبر بمعاملات منخفضة.** احقن المعاملات فتعمل اختبارات الوحدات بكلفة ضئيلة بينما يثبّت اختبار تكامل قيم الإنتاج.

## استخدامات معروفة

- خزّنت أنظمة Unix تجزئات كلمات مرور مملّحة منذ أواخر السبعينيات؛ وتستخدم توزيعات Linux الحديثة yescrypt أو crypt المبنية على SHA-512 في `/etc/shadow`.
- يستخدم إطار Django افتراضيًا PBKDF2 مع SHA-256 ويدعم Argon2 وbcrypt، مرقيًا التجزئات عند تسجيل الدخول حين تتغير الإعدادات.
- يخزن `DelegatingPasswordEncoder` في Spring Security بادئة معرّف خوارزمية حتى تستطيع التطبيقات الترحيل بين المرمّزات.
- فازت Argon2 بمسابقة تجزئة كلمات المرور عام 2015 ووُحّدت الآن في RFC 9106.
- لا تزال bcrypt، التي قدمها OpenBSD عام 1999، الافتراضية في أطر كثيرة، منها `has_secure_password` في Ruby on Rails.

## أنماط ذات صلة

- [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/): تضيف عاملًا لا تستطيع كلمة مرور مسروقة أو مكسورة توفيره.
- [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/): اعتمادات آلات عالية العشوائية، تُخزن بتجزئة سريعة لا بطيئة.
- [إدارة الأسرار](../إدارة-الأسرار/): الموطن الصحيح للفلفل، وللأسرار التي يجب أن تقرأها خدمتك مجددًا.
- [تشفير المظروف](../تشفير-المظروف/): النظير القابل للعكس، للبيانات التي يجب فك تشفيرها لاحقًا؛ وينبغي ألا تُشفّر كلمات المرور بدلًا من تجزئتها أبدًا.
- [تحديد المعدل](../تحديد-المعدل/): يحد التخمين عبر الإنترنت والمعالج الذي يستطيع مهاجم إجبارك على إنفاقه.
- [الدفاع المتعمق](../الدفاع-المتعمق/): تحد التجزئة ضرر الاختراق؛ ولا تمنع الاختراق.
- [آمن افتراضيًا](../آمن-افتراضيًا/): الأطر التي تجزئ كلمات المرور بشكل صحيح جاهزةً تعفي كل فريق من إتقانها وحده.

## المراجع وقراءات إضافية

- OWASP Cheat Sheet Series، «Password Storage Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
- National Institute of Standards and Technology، *Digital Identity Guidelines: Authentication and Authenticator Management*، NIST SP 800-63B-4، 2025. <https://doi.org/10.6028/NIST.SP.800-63B-4>
- Robert Morris وKen Thompson، «Password Security: A Case History»، *Communications of the ACM*، المجلد 22، العدد 11، 1979.
- Niels Provos وDavid Mazières، «A Future-Adaptable Password Scheme»، USENIX Annual Technical Conference، 1999. <https://www.usenix.org/legacy/events/usenix99/provos/provos.pdf>
- A. Biryukov وD. Dinu وD. Khovratovich وS. Josefsson، «Argon2 Memory-Hard Function for Password Hashing and Proof-of-Work Applications»، RFC 9106، IETF، 2021. <https://www.rfc-editor.org/rfc/rfc9106>
- C. Percival وS. Josefsson، «The scrypt Password-Based Key Derivation Function»، RFC 7914، IETF، 2016. <https://www.rfc-editor.org/rfc/rfc7914>
- K. Moriarty وB. Kaliski وA. Rusch، «PKCS #5: Password-Based Cryptography Specification Version 2.1»، RFC 8018، IETF، 2017. <https://www.rfc-editor.org/rfc/rfc8018>
- Password Hashing Competition. <https://www.password-hashing.net/>
- توثيق Node.js، «Crypto». <https://nodejs.org/api/crypto.html>
- ويكيبيديا، «Salt (cryptography)». <https://en.wikipedia.org/wiki/Salt_(cryptography)>
