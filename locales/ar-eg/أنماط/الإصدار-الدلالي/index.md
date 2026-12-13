---
title: الإصدار الدلالي
slug: الإصدار-الدلالي
category: devops
kind: pattern
summary: رمّز وعد التوافق لكل إصدار في رقم إصدار MAJOR.MINOR.PATCH حتى يستطيع المستهلكون الترقية بأمان وآليًا.
aliases:
  - الإصدار الدلالي
  - SemVer
  - الإصدار الدلالي
  - Semantic Versioning
tags:
  - versioning
  - releases
  - dependencies
  - api-design
related:
  - إصدارات-واجهة-برمجة-التطبيقات
  - إيقاف-واجهة-برمجة-التطبيقات
  - جحيم-التبعيات
  - التوسيع-والتقليص
  - القارئ-المتسامح
  - العقود-الموجهة-من-المستهلك
  - مبدأ-تكافؤ-إعادة-الاستخدام-والإصدار
  - المستودع-الأحادي
---
# الإصدار الدلالي

## ملخص

تعطي الإصدارات الدلالية كل إصدار من مكتبة أو واجهة برمجية رقمًا من ثلاثة أجزاء، MAJOR.MINOR.PATCH، وتلحق معنى ثابتًا بكل جزء: الزيادة الرئيسية تكسر التوافق، والزيادة الثانوية تضيف ميزات متوافقة مع السابق، وزيادة الترقيع تصلح العلل دون تغيير الواجهة. ولأن الرقم يذكر وعدًا، يستطيع المستهلكون إعلان نطاقات مثل «أي 2.x عند 2.4.0 أو فوقه» وترك الأدوات تلتقط الإصلاحات والميزات دون خوف من تغيير كاسر مفاجئ.

## أسماء أخرى

SemVer. يعرّف المخطط مواصفة Semantic Versioning 2.0.0 على semver.org.

## الغرض

جعل أثر التوافق لإصدار قابلًا للقراءة الآلية، حتى يبلّغ المنتجون عن التغييرات الكاسرة صراحة ويستطيع المستهلكون أتمتة الترقيات الآمنة مع رفض غير الآمنة.

## المشكلة

افترض أن فريقك ينشر `@acme/inventory-client`، حزمة TypeScript تستخدمها كل خدمات الطلبات، والتنفيذ، والتقارير لحجز المخزون. تُرقّم الإصدارات بالتاريخ، أو بما بدا صحيحًا ذلك اليوم: 4.7، ثم 4.8، ثم 5.0 لأن التسويق طلبه، ثم 5.0.1 الذي أعاد بهدوء تسمية `reserve()` إلى `reserveStock()`.

لا يستطيع المستهلكون معرفة من الرقم أي الترقيات آمنة. تثبّت بعض الفرق الإصدار بالضبط ولا ترقّي أبدًا، فتفوتها إصلاحات حرجة لعلة تقريب تبيع مخزونًا أكثر من الموجود. وتعوم أخرى إلى «الأحدث» وتنكسر في الثانية فجرًا حين تُشحن دالة معاد تسميتها فيما بدا إصدارًا ثانويًا. وتعتمد خدمة ثالثة على العميل بشكل غير مباشر عبر مكتبة تقارير مشتركة، ثبّتت إصدارًا مختلفًا بالضبط، والآن إما يثبّت مدير الحزم نسختين أو يرفض الحل إطلاقًا. هذا التشابك [جحيم الاعتماديات](https://en.wikipedia.org/wiki/Dependency_hell)، ويسوء مع كل حزمة تضيفها.

المشكلة الكامنة أن رقم الإصدار الإشارة الوحيدة التي تراها معظم الأدوات، وهنا لا يحمل أي معلومات عن التوافق.

## السياق والقوى المؤثرة

- **يريد المستهلكون الإصلاحات دون جهد.** ينبغي أن تصل ترقيعات الأمان وإصلاحات العلل مع تحديث روتيني، لا مشروع ترحيل.
- **يخشى المستهلكون الكسر أكثر مما يريدون الميزات.** إن كانت أي ترقية قد تكسرهم، يتوقفون عن الترقية تمامًا.
- **يحتاج المنتجون إلى التطور.** المكتبة المجمدة للأبد لتجنب كسر أي أحد تراكم أخطاءً لا تستطيع إصلاحها أبدًا.
- **تضاعف الاعتماديات المتعدية القيود.** يجب أن يجد مدير الحزم إصدارًا واحدًا يرضي كل نطاق في الرسم؛ والتثبيتات بالضبط تجعل ذلك شبه مستحيل.
- **يسيء البشر تقدير التوافق.** ما يُعد «كاسرًا» دقيق: إزالة حقل اختياري من استجابة، أو تضييق نوع، أو تغيير قيمة افتراضية كلها قد تكسر أحدًا.
- **لا تقرأ الأدوات إلا الأرقام.** يعمل حل النطاقات، وروبوتات التحديث الآلي، وملفات القفل كلها على سلاسل الإصدارات، فيجب أن يعيش المعنى في السلسلة.

## الحل

تبنَّ اصطلاح [إصدار البرمجيات](https://en.wikipedia.org/wiki/Software_versioning) الذي تعرّفه مواصفة Semantic Versioning:

1. **أعلن واجهة برمجية عامة.** اكتب ما هو مشمول: الدوال والأنواع المصدّرة، ونقاط نهاية HTTP، ومفاتيح الإعدادات، وأعلام سطر الأوامر، وصيغ الملفات. ولا يتحدث رقم الإصدار إلا عن هذا السطح.
2. **رقّم الإصدارات MAJOR.MINOR.PATCH.** زِد PATCH لإصلاحات العلل المتوافقة مع السابق، وMINOR للوظائف الجديدة المتوافقة مع السابق (بما فيها الإهمالات)، وMAJOR لأي تغيير غير متوافق. وزيادة جزء تعيد الأجزاء على يمينه إلى صفر.
3. **لا تعدّل أبدًا إصدارًا منشورًا.** حالما يُنشر 2.4.1، تثبت محتوياته. أصلح الأخطاء بإصدار جديد.
4. **عامل 0.y.z تطويرًا أوليًا.** قد يتغير أي شيء في أي وقت، وينبغي ألا تُعتبر الواجهة البرمجية العامة مستقرة. والإصدار 1.0.0 هو اللحظة التي تبدأ فيها بتقديم الوعد.
5. **استخدم لواحق ما قبل الإصدار والبناء.** ما قبل الإصدار مثل `3.0.0-rc.1` يُرتّب قبل `3.0.0` ويشير إلى عدم الاستقرار. وبيانات البناء الوصفية مثل `+sha.5114f85` معلوماتية وتُتجاهل عند مقارنة الأسبقية.

المشاركون:

- **المنتج**: الفريق الذي يملك الحزمة أو الواجهة البرمجية ويقرر الزيادة لكل إصدار.
- **عقد الواجهة البرمجية العامة**: السطح الموثّق الذي يصفه الإصدار.
- **رقم الإصدار**: الوعد المرمّز.
- **المستهلك**: الكود الذي يعتمد على الحزمة ويعلن نطاقًا مقبولًا.
- **المحلّل**: مدير الحزم أو روبوت التحديث الذي يختار إصدارات ملموسة ترضي كل نطاق معلن.

## البنية

```mermaid
flowchart LR
    C[Change merged] --> K{Effect on public API?}
    K -- incompatible --> MA[Bump MAJOR<br/>reset MINOR and PATCH]
    K -- new, compatible --> MI[Bump MINOR<br/>reset PATCH]
    K -- fix only --> PA[Bump PATCH]
    K -- none --> NO[No release needed]
    MA --> PUB[Publish immutable version]
    MI --> PUB
    PA --> PUB
    PUB --> RES[Resolver matches consumer ranges]
    RES --> U1[Consumer on ^2.4.0 gets 2.x updates]
    RES --> U2[Consumer must opt in to 3.0.0]
```

يُصنّف كل تغيير بأثره على الواجهة البرمجية العامة المعلنة. يحدد التصنيف الزيادة، وتنتج الزيادة إصدارًا ثابتًا جديدًا، ويستخدم المحلّلون النطاق المعلن للمستهلك لتقرير هل يُلتقط ذلك الإصدار آليًا. تتدفق الإصدارات الثانوية والترقيعية إلى المستهلكين وحدها؛ وينتظر الإصدار الرئيسي حتى يختار كل مستهلك الترحيل.

## مثال

تنفذ الوحدة التالية أجزاء Semantic Versioning التي يحتاجها خط إصدار: التحليل بالقواعد الرسمية، ومقارنة الأسبقية (بما فيها قواعد ما قبل الإصدار)، وفحص نطاق القبعة كما يفسره npm، واشتقاق الإصدار التالي من إيداعات مكتوبة بأسلوب Conventional Commits.

```typescript
export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: readonly (string | number)[];
  readonly build: readonly string[];
}

// Grammar from semver.org, without named groups.
const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parse(text: string): SemVer {
  const match = SEMVER_PATTERN.exec(text.trim());
  if (!match) throw new Error(`Not a semantic version: "${text}"`);
  const [, major, minor, patch, pre, build] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: pre ? pre.split(".").map((id) => (/^\d+$/.test(id) ? Number(id) : id)) : [],
    build: build ? build.split(".") : [],
  };
}

export function format(v: SemVer): string {
  const pre = v.prerelease.length > 0 ? `-${v.prerelease.join(".")}` : "";
  const build = v.build.length > 0 ? `+${v.build.join(".")}` : "";
  return `${v.major}.${v.minor}.${v.patch}${pre}${build}`;
}

function compareIdentifiers(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "number") return -1; // numeric identifiers sort before alphanumeric ones
  if (typeof b === "number") return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// Negative if a < b, zero if equal precedence, positive if a > b. Build metadata is ignored.
export function compare(a: SemVer, b: SemVer): number {
  const core = a.major - b.major || a.minor - b.minor || a.patch - b.patch;
  if (core !== 0) return Math.sign(core);

  const aPre = a.prerelease.length > 0;
  const bPre = b.prerelease.length > 0;
  if (!aPre || !bPre) return Number(bPre) - Number(aPre); // a release outranks its pre-releases

  const length = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < length; i++) {
    const x = a.prerelease[i];
    const y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const result = compareIdentifiers(x, y);
    if (result !== 0) return Math.sign(result);
  }
  return 0;
}

// npm-style caret range: ^1.2.3 means >=1.2.3 <2.0.0, ^0.2.3 means >=0.2.3 <0.3.0.
export function satisfiesCaret(version: SemVer, base: SemVer): boolean {
  if (compare(version, base) < 0) return false;
  const sameCore =
    version.major === base.major && version.minor === base.minor && version.patch === base.patch;
  if (version.prerelease.length > 0 && !(base.prerelease.length > 0 && sameCore)) return false;
  if (base.major > 0) return version.major === base.major;
  if (base.minor > 0) return version.major === 0 && version.minor === base.minor;
  return version.major === 0 && version.minor === 0 && version.patch === base.patch;
}

export type ChangeKind = "breaking" | "feature" | "fix" | "internal";

export function classifyCommit(message: string): ChangeKind {
  const [header = "", ...body] = message.split("\n");
  const breakingFooter = body.some((line) => /^BREAKING[ -]CHANGE:/.test(line));
  if (/^\w+(\([^)]*\))?!:/.test(header) || breakingFooter) return "breaking";
  if (/^feat(\([^)]*\))?:/.test(header)) return "feature";
  if (/^fix(\([^)]*\))?:/.test(header)) return "fix";
  return "internal";
}

export function bump(current: SemVer, changes: readonly ChangeKind[]): SemVer {
  const fresh = { prerelease: [], build: [] };
  const { major, minor, patch } = current;
  if (changes.includes("breaking")) {
    // Before 1.0.0 nothing is promised; by convention breaking changes bump MINOR.
    return major === 0
      ? { ...fresh, major: 0, minor: minor + 1, patch: 0 }
      : { ...fresh, major: major + 1, minor: 0, patch: 0 };
  }
  if (changes.includes("feature")) return { ...fresh, major, minor: minor + 1, patch: 0 };
  if (changes.includes("fix")) return { ...fresh, major, minor, patch: patch + 1 };
  return current;
}
```

هكذا تستخدمها مهمة إصدار عميل المخزون، وهكذا يتفاعل نطاق مستهلك:

```typescript
const current = parse("2.4.1");
const commits = [
  "fix(stock): round reserved quantities down instead of up",
  "feat(stock): add reserveBatch() for multi-line orders",
  "docs: explain warehouse codes",
];

const next = bump(current, commits.map(classifyCommit));
console.log(format(next)); // "2.5.0"

// The order service declared "@acme/inventory-client": "^2.4.0".
const declared = parse("2.4.0");
console.log(satisfiesCaret(next, declared));               // true: picked up automatically
console.log(satisfiesCaret(parse("3.0.0"), declared));     // false: needs a deliberate upgrade
console.log(satisfiesCaret(parse("2.6.0-rc.1"), declared)); // false: pre-releases are opt-in
console.log(compare(parse("3.0.0-rc.2"), parse("3.0.0-rc.10")) < 0); // true: numeric comparison
```

لاحظ أن `rc.2` يُرتّب قبل `rc.10` لأن المعرّفات الرقمية تُقارن أرقامًا. والترتيب النصي البسيط يخطئ في هذا، وهذا سبب لاستخدام تنفيذ حقيقي بدلًا من مقارنة السلاسل في سكربتات الإصدار.

## متى تستخدمه

- تنشر مكتبة، أو SDK، أو واجهة برمجية لإضافات، أو أداة سطر أوامر تعتمد عليها فرق أخرى أو العامة عبر مدير حزم.
- يعلن المستهلكون نطاقات إصدارات ويعتمدون على محلّل لاختيار إصدارات ملموسة.
- تريد أن تدمج أدوات التحديث الآلي الترقيات الترقيعية والثانوية بثقة.
- تحتاج قاعدة واضحة قابلة للفرض لمتى يُطلب دليل ترحيل ونافذة إهمال.
- يجب أن تتفق عدة حزم في رسم اعتماديات على إصدار متوافق من اعتمادية مشتركة.

## متى لا تستخدمه

- لتطبيق مستخدم نهائي أو موقع ويب بلا مستهلكين برمجيين. لا أحد يحل نطاقًا مقابل موقعك التسويقي؛ ويبلّغ رقم بناء أو [الإصدار التقويمي](https://calver.org/) أكثر.
- للحزم التي تتحرك بخطى متزامنة داخل [المستودع الأحادي](../المستودع-الأحادي/) ولا تُستهلك أبدًا من الخارج؛ هناك، بصمة الإيداع هي الإصدار.
- لواجهة ويب برمجية تتحكم في نشرها ولا يستطيع العملاء اختيار إصدار. استخدم [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/) بإصدارات صريحة طويلة العمر مثل `/v2` بدلًا من رقم ثلاثي يتغير أسبوعيًا.
- حين لا تكون مستعدًا للوفاء بالوعد. رقم SemVer الذي يكذب أسوأ من تاريخ، لأن الأدوات تثق به.
- لصيغ البيانات أو البروتوكولات بقرّاء وكتّاب مستقلين، حيث تهم قواعد التوافق الأمامي والخلفي ([القارئ المتسامح](../القارئ-المتسامح/)، وقواعد تطور المخططات) أكثر من رقم واحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| التوافق مقروء للبشر والأدوات | يتطلب تقرير ما هو «كاسر» حكمًا وانضباطًا |
| يحصل المستهلكون على الإصلاحات آليًا عبر النطاقات | كل إصلاح علة يغير السلوك كاسر لأحد ما (قانون Hyrum) |
| يستطيع المحلّلون إزالة تكرار الاعتماديات المشتركة | قد تقسم الزيادات الرئيسية منظومة إلى جزر غير متوافقة |
| يعطي محفزًا واضحًا لأدلة الترحيل والإهمالات | يشجع إصدارات رئيسية كبيرة نادرة مؤلمة التبني |
| مفهوم على نطاق واسع؛ يدعمه كل مدير حزم رئيسي | لا يقول شيئًا عن جودة الإصدار، أو أدائه، أو أمانه |

التوتر المحوري بين الصدق والراحة. يلاحظ قانون Hyrum أنه مع عدد كافٍ من المستخدمين، سيعتمد أحد ما على كل سلوك مرصود في نظامك، فالقراءة الصارمة ستجعل تقريبًا كل تغيير رئيسيًا. والمنتجون الذين يزيدون الرئيسي كثيرًا يدرّبون المستهلكين على تجاهل الزيادات الرئيسية أو التثبيت للأبد؛ والمنتجون الذين يزيدون نادرًا جدًا يكسرون الناس في الإصدارات الثانوية ويدمرون الثقة. والحل العملي تعريف الواجهة البرمجية العامة بضيق وصراحة، واختبارها بمقارنة الواجهات الآلية و[العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/)، وتطويرها بـ[التوسيع والتقليص](../التوسيع-والتقليص/) حتى تكون معظم التغييرات إضافية وثانوية، مع تجميع الإزالات في إصدارات رئيسية معلنة جيدًا.

## ملاحظات التنفيذ

- **أتمت الزيادة.** اشتق الإصدار التالي من رسائل الإيداع (Conventional Commits) أو من ملاحظات لكل تغيير (كما تفعل أداة Changesets) بدلًا من إنسان يكتب رقمًا وقت الإصدار.
- **قارن الواجهة البرمجية العامة في CI.** تستطيع الأدوات التي تستخرج سطح الأنواع المصدّرة لحزمة TypeScript إفشال بناء حين لا تصاحب إزالةً أو تغييرَ توقيع زيادةٌ رئيسية.
- **أهمل في ثانوي، وأزل في رئيسي.** علّم الدالة القديمة مهملة، واشحن بديلها، ولا تزلها إلا في الرئيسي التالي. انظر [إيقاف واجهة برمجة التطبيقات](../إيقاف-واجهة-برمجة-التطبيقات/).
- **اشحن ما قبل الإصدارات للرئيسيات.** انشر `3.0.0-rc.1` تحت وسم توزيع منفصل حتى يستطيع المتبنون الأوائل الاختبار دون أن يستلمه الجميع.
- **احتفظ بسجل تغييرات.** جمّع المدخلات تحت Added، وChanged، وDeprecated، وRemoved، وFixed، وSecurity حتى يرى المستهلكون ما تحتويه الزيادة.
- **راقب التغييرات على مستوى الأنواع.** في TypeScript، تضييق نوع معامل، أو توسيع نوع إرجاع، أو جعل خاصية اختيارية مطلوبة كاسر حتى حين لا يتغير سلوك وقت التشغيل.
- **غادر 0.x سريعًا.** البقاء في 0.y.z لسنوات بينما تعتمد أنظمة إنتاج عليك لا يعطي المستهلكين أي حماية. أصدر 1.0.0 حالما يعتمد مستخدمون حقيقيون على الواجهة البرمجية.
- **لا تعد النشر أبدًا.** إن كان 2.4.1 مكسورًا، انشر 2.4.2. تمنع معظم السجلات الكتابة فوق إصدار، وينبغي أن تعامل ذلك ميزة.

## استخدامات معروفة

- تفسر npm، وYarn، وpnpm نطاقات القبعة (`^`) والتيلدا (`~`) وفق Semantic Versioning، مستخدمة مكتبة `node-semver`.
- يعامل Cargo، مدير حزم Rust، متطلب الإصدار المجرد متطلب قبعة يتبع قواعد SemVer.
- تتطلب وحدات Go وسوم إصدارات دلالية، ويجب أن تتضمن الوحدة عند الإصدار الرئيسي 2 أو أعلى الإصدار الرئيسي في مسار استيرادها («الإصدار الدلالي للاستيراد»).
- يحل Composer لـPHP وBundler لـRuby قيود الاعتماديات باستخدام نطاقات بأسلوب SemVer.
- تحمل مخططات Helm إصدار SemVer للمخطط نفسه.

## أنماط ذات صلة

- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): يصدر عقد واجهة برمجية شبكية؛ ويصدر SemVer أثرًا موزعًا.
- [إيقاف واجهة برمجة التطبيقات](../إيقاف-واجهة-برمجة-التطبيقات/): العملية التي تعلن الإزالات قبل الإصدار الرئيسي الذي ينفذها.
- [جحيم التبعيات](../جحيم-التبعيات/): النمط المضاد الذي تساعد نطاقات SemVer المحلّل على الهروب منه.
- [التوسيع والتقليص](../التوسيع-والتقليص/): يبقي معظم التغييرات إضافية فتُشحن إصدارات ثانوية.
- [القارئ المتسامح](../القارئ-المتسامح/): يجعل المستهلكين مرنين أمام التغييرات الإضافية، فتكون الإصدارات الثانوية آمنة فعلًا.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): يتحقق من أن الإصدار لا يكسر المستهلكين المعروفين، داعمًا الرقم بالاختبارات.
- [مبدأ تكافؤ إعادة الاستخدام والإصدار](../مبدأ-تكافؤ-إعادة-الاستخدام-والإصدار/): وحدة إعادة الاستخدام هي وحدة الإصدار، وهي ما يحصل على رقم إصدار.
- [المستودع الأحادي](../المستودع-الأحادي/): بديل يبني فيه المستهلكون الداخليون دائمًا مقابل الرأس، مقللًا الحاجة إلى نطاقات الإصدارات.

## المراجع وقراءات إضافية

- Tom Preston-Werner، «Semantic Versioning 2.0.0». المواصفة، بما فيها التعبير النمطي الرسمي. <https://semver.org/spec/v2.0.0.html>
- توثيق npm، «About semantic versioning». <https://docs.npmjs.com/about-semantic-versioning>
- npm، `node-semver`، التنفيذ المرجعي للنطاقات الذي يستخدمه npm. <https://github.com/npm/node-semver>
- Conventional Commits 1.0.0، اصطلاح رسائل إيداع يُربط بزيادات SemVer. <https://www.conventionalcommits.org/en/v1.0.0/>
- Olivier Lacan، «Keep a Changelog» 1.1.0. <https://keepachangelog.com/en/1.1.0/>
- Russ Cox، «Semantic Import Versioning»، research!rsc، 2018. <https://research.swtch.com/vgo-import>
- Hyrum Wright، «Hyrum's Law». <https://www.hyrumslaw.com/>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly، 2020، الفصل 21، «Dependency Management». <https://abseil.io/resources/swe-book>
- Calendar Versioning، مخطط بديل للتطبيقات والإصدارات القائمة على الزمن. <https://calver.org/>
- ويكيبيديا، «Software versioning». <https://en.wikipedia.org/wiki/Software_versioning>
