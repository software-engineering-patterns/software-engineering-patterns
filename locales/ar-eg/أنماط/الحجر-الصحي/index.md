---
title: الحجر الصحي
slug: الحجر-الصحي
category: cloud
kind: pattern
summary: احتجز أدوات الأطراف الثالثة مثل الحزم، وصور الحاويات، وصور أنظمة التشغيل في منطقة معزولة حتى تتحقق منها عملية آلية وتعلّمها آمنة للاستخدام.
aliases:
  - الحجر الصحي
  - حجر الأدوات
  - حجر الاعتماديات
  - Quarantine
  - Artifact Quarantine
  - Dependency Quarantine
tags:
  - security
  - supply-chain
  - devops
  - governance
related:
  - حارس-البوابة
  - الدفاع-المتعمق
  - خط-أنابيب-النشر
  - السياسة-كشيفرة
  - صندوق-الرمل
  - ابنِ-مرة-انشر-مرات
  - معمارية-انعدام-الثقة
---
# الحجر الصحي

## ملخص

يعامل نمط الحجر الصحي كل أداة تأتي من خارج فريقك غير موثوقة حتى يثبت العكس. فتحط الحزم الجديدة، وصور الحاويات، ووحدات البنية التحتية، وصور المورّدين في مخزن معزول، وتجتاز مجموعة محددة من الفحوص الآلية، وعندها فقط تُنشر في مخزن موثوق يُسمح للبناءات والنشرات باستخدامه. وكل ما يخفق يبقى محبوسًا.

## أسماء أخرى

حجر الأدوات (Artifact quarantine) وحجر الاعتماديات (dependency quarantine). وكثيرًا ما تسمي منتجات المستودعات نقطة الفرض جدار حماية المستودع (repository firewall).

## الغرض

ضمان ألا تدخل برمجيات الأطراف الثالثة عبء عملك إلا بعد التحقق منها مقابل معايير صريحة معتمدة من المؤسسة، وجعل استهلاك أداة لم تجتز الفحص مستحيلًا.

## المشكلة

يشغّل فريق منصة بضع مئات من الخدمات. ويضيف المطورون حزم npm، ويسحبون صورًا أساسية من سجلات حاويات عامة، وينسخون وحدات Terraform من مستودعات مجتمعية كلما احتاجوها. وتجلب البناءات الاعتماديات مباشرة من الإنترنت العام.

في يوم اثنين تنشر حزمة شائعة تعتمد عليها مكتبة تسجيل إصدار ترقيع جديدًا. كان حساب المشرف مخترقًا، ويحوي الإصدار الجديد نصًا بعد التثبيت يقرأ متغيرات البيئة ويرسلها إلى خادم بعيد. ولأن الخدمات لا تثبّت إلا الإصدارات الرئيسية، يسحب كل بناء يعمل ذلك اليوم الترقيع الجديد. وتحمل مشغّلات التكامل المستمر بيانات اعتماد النشر في بيئتها. وحين يلاحظ أحد التنبيه، تكون عشرات البناءات قد نفّذت النص.

لم يكن شيء في شيفرة الفريق خاطئًا. كان الضعف في المسار الذي تبلغ به الشيفرة الخارجية أنظمتهم: لم تكن هناك نقطة تفتيش بين «نشر أحدهم هذا» و«نفّذه بناؤنا». والحوادث الحقيقية بهذا الشكل، مثل الحزم ذات الأسماء المقلدة، وحسابات المشرفين المختطفة، وهجمات خلط الاعتماديات، تُعرف مجتمعة بـ[هجمات سلسلة الإمداد](https://en.wikipedia.org/wiki/Supply_chain_attack). ويجد مسح التطبيق المنتهي لاحقًا بعض المشكلات، لكن بحلول ذلك تكون الشيفرة الخبيثة قد عملت على بنية البناء التحتية.

## السياق والقوى المؤثرة

- **برمجيات الأطراف الثالثة لا مفر منها.** التطبيقات الحديثة في معظمها اعتماديات مفتوحة المصدر، وصور أساسية عامة، ومكوّنات مورّدين.
- **المصادر العامة ليست تحت سيطرتك.** يمكن استبدال الحزم، أو سحبها، أو تقليد أسمائها، أو نشرها من حساب مسروق.
- **يحتاج المطورون السرعة.** العملية التي تستغرق أسبوعًا لاعتماد إصدار ترقيع ستُتجاوز.
- **تعتمد الفحوص على نوع الأداة.** التحقق من صورة نظام تشغيل يختلف عن التحقق من حزمة Python wheel أو مخطط Helm.
- **تتآكل الثقة.** الأداة التي كانت نظيفة أمس قد يُكشف لها غدًا عن ثغرة حرجة.
- **يجب أن يكون الفرض تقنيًا.** السياسة التي تقول «استخدم الحزم المعتمدة فقط» تُتجاهل ما لم تعجز البناءات فعليًا عن بلوغ غير المعتمدة.
- **الملكية المركزية مقابل المحلية.** يستطيع فريق مركزي توحيد العملية، لكن قد تكون لكل عبء متطلبات إضافية.

## الحل

قسّم تخزين الأدوات إلى منطقتين وضع عملية تحقق آلية بينهما.

1. **الطلب.** يطلب مستهلك (مطوّر، أو خط إنتاج، أو روبوت اعتماديات) أداة بمصدرها وإصدارها الدقيق أو ملخصها. ولا شيء قابل للاستخدام بعد.
2. **الاستيعاب.** تفحص عملية الحجر أن الطلب مفوَّض، وتجلب الأداة من المصدر الخارجي، وتخزّنها في مخزن غير موثوق لا تستطيع البناءات قراءته.
3. **التحقق.** تعمل سلسلة فحوص على الأداة. وتشمل الفحوص النموذجية السلامة (التجزئة تطابق ما نشره المصدر)، والمنشأ (توقيع أو شهادة صالحة من الناشر المتوقع)، والثغرات المعروفة، وكشف البرمجيات الخبيثة، وتوافق الترخيص، والقواعد الخاصة بالنوع مثل «لا نصوص تثبيت» أو «الصورة تعمل بغير الجذر».
4. **القرار والنشر.** إن اجتاز كل فحص مطلوب، تُنسخ الأداة دون تغيير إلى مخزن موثوق، مشروحة بتقرير تحقق. ويسجل التقرير ما فُحص، والنتائج، وتاريخ انتهاء لا يعود الحكم بعده صالحًا. وإن أخفق أي فحص، تبقى الأداة في الحجر ويُخبَر الطالب بالسبب.
5. **الإشارة.** تُصدر العملية حدثًا حتى يعرف المستهلكون ولوحات المعلومات أن الأداة متاحة أو مرفوضة.

يُهيأ المستهلكون لحل الاعتماديات من المخزن الموثوق فقط. وتجعل ضوابط الشبكة والهوية المخزن غير الموثوق والإنترنت العام غير قابلين للبلوغ من وكلاء البناء.

لا يعدّل الحجر الأداة أبدًا. إنه يقرر، لا يصلح. وإصلاح اعتمادية ضعيفة يعني طلب إصدار أحدث وتمريره عبر الحجر أيضًا.

المشاركون:

- **المستهلك**: يطلب الأدوات ولا يستخدم إلا الموثوقة.
- **المصدر الخارجي**: سجل عام، أو موقع تنزيل مورّد، أو مستودع مجتمعي.
- **المخزن غير الموثوق**: منطقة احتجاز معزولة للأدوات المجلوبة غير المتحقق منها.
- **خط التحقق**: مجموعة الفحوص القابلة للتهيئة، كثيرًا معرّفة بـ[السياسة كشيفرة](../السياسة-كشيفرة/).
- **المخزن الموثوق**: السجل أو التغذية الداخلية التي تستهلك منها البناءات والنشرات.
- **تقرير التحقق**: الدليل الموقّع أو المخزن لكل قرار، بانتهاء.

## البنية

```mermaid
flowchart LR
    Dev[Consumer] -->|1. request name@version| Intake[Quarantine intake]
    Intake -->|2. fetch| Public[(Public registry)]
    Intake -->|store| Untrusted[(Untrusted store)]
    Untrusted --> Checks{3. Verification checks}
    Checks -->|pass| Trusted[(Trusted registry)]
    Checks -->|fail| Rejected[Rejected, reason recorded]
    Trusted -->|5. event: available| Dev
    Build[Build agents] -->|resolve only| Trusted
    Build -.-x|blocked by network policy| Public
```

يطلب المستهلك أداة محددة. ويجلبها الاستيعاب إلى المخزن غير الموثوق. وتعمل الفحوص هناك، حيث لا شيء يستطيع تنفيذها جزءًا من بناء. وتُنسخ الأدوات الناجحة، بايتًا ببايت، إلى السجل الموثوق مع تقريرها؛ وتُسجل المخفقة مع السبب. ولا يستطيع وكلاء البناء بلوغ إلا السجل الموثوق، وهي القطعة التي تحوّل السياسة إلى ضابط مفروض.

## مثال

تعالج هذه الخدمة بـTypeScript طلبات الحجر لحزم npm. كل فحص دالة صغيرة تُرجع حكمًا، فتستطيع أنواع الأدوات المختلفة توصيل قوائم فحوص مختلفة. والسجل والماسحات واجهات، لأنها عمليًا منتجات خارجية.

```typescript
type Verdict = { check: string; passed: boolean; severity: "blocking" | "advisory"; detail: string };

interface ArtifactRef { ecosystem: "npm"; name: string; version: string }

interface FetchedArtifact {
  ref: ArtifactRef;
  tarball: Uint8Array;
  sha512: string;            // computed locally, base64
  publishedIntegrity: string; // what the registry metadata claims
  manifest: { scripts?: Record<string, string>; license?: string };
  attestation?: { issuer: string; subject: string };
}

interface VerificationReport {
  ref: ArtifactRef;
  sha512: string;
  verdicts: Verdict[];
  trusted: boolean;
  verifiedAt: string;
  expiresAt: string;
}

type Check = (artifact: FetchedArtifact) => Promise<Verdict>;

interface QuarantineDeps {
  fetchFromUpstream(ref: ArtifactRef): Promise<FetchedArtifact>;
  saveUntrusted(artifact: FetchedArtifact): Promise<void>;
  publishTrusted(artifact: FetchedArtifact, report: VerificationReport): Promise<void>;
  recordRejection(report: VerificationReport): Promise<void>;
  emit(event: { type: "ArtifactTrusted" | "ArtifactRejected"; report: VerificationReport }): Promise<void>;
  now(): Date;
}

export class PackageQuarantine {
  constructor(
    private readonly deps: QuarantineDeps,
    private readonly checks: Check[],
    private readonly validityDays = 30,
  ) {}

  async process(ref: ArtifactRef): Promise<VerificationReport> {
    if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(ref.version)) {
      throw new Error(`Exact versions only; got "${ref.version}"`);
    }
    const artifact = await this.deps.fetchFromUpstream(ref);
    await this.deps.saveUntrusted(artifact);

    // Run every check so the report is complete, even after a failure.
    const verdicts = await Promise.all(
      this.checks.map((check) =>
        check(artifact).catch((error: unknown): Verdict => ({
          check: check.name || "unknown",
          passed: false, // a check that crashes is a failure, never a pass
          severity: "blocking",
          detail: `check errored: ${String(error)}`,
        })),
      ),
    );

    const now = this.deps.now();
    const report: VerificationReport = {
      ref,
      sha512: artifact.sha512,
      verdicts,
      trusted: verdicts.every((v) => v.passed || v.severity === "advisory"),
      verifiedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + this.validityDays * 86_400_000).toISOString(),
    };

    if (report.trusted) {
      await this.deps.publishTrusted(artifact, report);
      await this.deps.emit({ type: "ArtifactTrusted", report });
    } else {
      await this.deps.recordRejection(report);
      await this.deps.emit({ type: "ArtifactRejected", report });
    }
    return report;
  }
}
```

الفحوص نفسها دوال عادية. وتغطي هذه الأربعة السلامة، والمنشأ، وتنفيذ الشيفرة وقت التثبيت، والثغرات المعروفة:

```typescript
declare const vulnerabilityDb: { lookup(ref: ArtifactRef): Promise<{ id: string; cvss: number }[]> };

const integrityMatches: Check = async function integrityMatches(a) {
  const ok = a.publishedIntegrity === `sha512-${a.sha512}`;
  return { check: "integrity", passed: ok, severity: "blocking", detail: ok ? "hash matches" : "hash mismatch" };
};

const hasProvenance: Check = async function hasProvenance(a) {
  const ok = a.attestation !== undefined && a.attestation.issuer.startsWith("https://");
  return { check: "provenance", passed: ok, severity: "advisory", detail: ok ? `attested by ${a.attestation!.issuer}` : "no attestation" };
};

const noInstallScripts: Check = async function noInstallScripts(a) {
  const risky = ["preinstall", "install", "postinstall"].filter((s) => a.manifest.scripts?.[s]);
  return { check: "install-scripts", passed: risky.length === 0, severity: "blocking", detail: risky.join(", ") || "none" };
};

const noCriticalVulns: Check = async function noCriticalVulns(a) {
  const critical = (await vulnerabilityDb.lookup(a.ref)).filter((v) => v.cvss >= 9);
  return { check: "vulnerabilities", passed: critical.length === 0, severity: "blocking", detail: critical.map((v) => v.id).join(", ") || "no critical findings" };
};

declare const deps: QuarantineDeps;
const quarantine = new PackageQuarantine(deps, [integrityMatches, hasProvenance, noInstallScripts, noCriticalVulns]);

const report = await quarantine.process({ ecosystem: "npm", name: "date-fns", version: "3.6.0" });
console.log(report.trusted ? "available in internal registry" : report.verdicts.filter((v) => !v.passed));
```

على جانب الاستهلاك، يشير مدير حزم البناء إلى السجل الموثوق فقط، وتعيد خطوة في خط الإنتاج فحص أن لكل أداة محلولة تقريرًا لم ينتهِ. ويعالج ذلك الفحص الثاني قوة «تآكل الثقة»: الأداة المعتمدة قبل 40 يومًا يجب إعادة التحقق منها قبل أن يستخدمها الإصدار التالي.

## متى تستخدمه

- حين يستهلك عبء عملك أدوات مبنية خارج فريقك: حزم مفتوحة المصدر، أو صور حاويات عامة، أو وحدات بنية تحتية مجتمعية، أو صور أنظمة تشغيل ومثبّتات من المورّدين.
- حين تكون لاعتمادية مخترقة عواقب خطيرة، مثل الوصول إلى بيانات اعتماد الإنتاج، أو بيانات العملاء، أو الأنظمة المنظمة.
- حين يجب أن تُثبت للمدققين أو العملاء أي مكوّنات الأطراف الثالثة اعتُمدت، ومن اعتمدها، وعلى أي دليل.
- حين تستهلك فرق كثيرة المصادر الخارجية نفسها وستستفيد من عملية تحقق واحدة مشتركة موحدة.
- حين تشغّل أصلًا سجل أدوات داخليًا أو مرآة وتستطيع جعلها المصدر الوحيد القابل للبلوغ.

## متى لا تستخدمه

- للأدوات التي يبنيها خط إنتاجك من مصدرك. فتلك تحتاج التوقيع والترقية عبر [خط أنابيب النشر](../خط-أنابيب-النشر/)، حيث يُبقي [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/) البايتات المختبرة متطابقة، لا الحجر.
- للتحقق من الطلبات أو البيانات غير الموثوقة وقت التشغيل. فتلك مهمة [حارس البوابة](../حارس-البوابة/) أو التحقق من المُدخلات، لا عملية أدوات.
- حين لا يملك الفريق قواعد تحقق متفقًا عليها. فالحجر بمعايير غامضة إما يعتمد كل شيء أو يحجب كل شيء.
- للنماذج الأولية المؤقتة بلا أسرار وبلا مسار إلى الإنتاج، حيث يفوق العبء المخاطرة.
- بديلًا عن المسح المستمر. فاجتياز الحجر حكم في لحظة زمنية، لا ضمان دائم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تبلغ الشيفرة غير الموثوقة البناءات أو الإنتاج دون فحص | يضيف تأخيرًا بين «يوجد إصدار جديد» و«نستطيع استخدامه» |
| ينشئ سجلًا قابلًا للتدقيق لكل أداة من طرف ثالث | يتطلب تشغيل مخزنين وخط تحقق وتأمينها |
| يمركز فحوص سلسلة الإمداد بدلًا من تكرارها لكل فريق | الإيجابيات الكاذبة تحجب المطورين وتدعو إلى الالتفاف |
| يُفرض بضوابط الشبكة والهوية، لا بحسن النية | يجب أن تنتظر ترقيعات الأمان العاجلة الحجر أيضًا ما لم يوجد مسار سريع |
| تفرض التقارير المنتهية إعادة تقييم دورية | لا تجد الفحوص إلا المشكلات المعروفة؛ قد تمر برمجيات خبيثة جديدة |

التوتر المحوري بين الأمان وتدفق عمل المطورين. فكل فحص تضيفه يخفض خطر أداة خبيثة أو ضعيفة، وكل فحص يضيف أيضًا تأخيرًا وطريقة أخرى لرفض طلب مشروع. وإن كان الحجر بطيئًا أو معتمًا، سينسخ المطورون الشيفرة يدويًا أو يجدون مسارًا آخر إلى الإنترنت، وتنتهي أقل أمانًا من قبل. أبقه سريعًا وذاتي الخدمة: فحوص آلية، ودقائق لا أيام، وأسباب رفض واضحة، ومسار معجّل لإصلاحات الأمان الحرجة لا يزال يشغّل الفحوص الحاجبة.

## ملاحظات التنفيذ

- **اطلب إصدارات أو ملخصات دقيقة.** حجر «latest» بلا معنى؛ فالأداة التي يشير إليها وسم قد تتغير بعد الاعتماد.
- **لا تنفّذ أبدًا أثناء التحقق إلا في عزل.** بعض الفحوص، مثل تحليل البرمجيات الخبيثة الديناميكي، تحتاج تشغيل الأداة. افعل ذلك في [صندوق الرمل](../صندوق-الرمل/) قابل للرمي ومقيد الشبكة، لا على وكلاء البناء المشتركين أبدًا.
- **أخفق مغلقًا.** الفحص الذي ينهار أو تنتهي مهلته إخفاق. والأداة بتقرير غير مكتمل غير موثوقة.
- **اجعل الالتفاف صعبًا.** احجب وصول وكلاء البناء المباشر إلى الإنترنت، واستخدم ضوابط الهوية حتى لا تستطيع الكتابة إلى المخزن الموثوق إلا عملية الحجر. وهنا يلتقي [الدفاع المتعمق](../الدفاع-المتعمق/) و[معمارية انعدام الثقة](../معمارية-انعدام-الثقة/) بالنمط.
- **أعد مسح الأدوات الموثوقة.** تُكشف ثغرات جديدة يوميًا. أعد تشغيل الفحوص على الأدوات المخزنة واسحب الثقة حين تظهر نتيجة حاجبة.
- **افصله عن حجر الاختبارات المتقلبة.** تقوم الفرق أيضًا بـ«حجر» الاختبارات غير الموثوقة بنقلها خارج المجموعة الرئيسية. وتلك الممارسة تتشارك الاسم، لا الغرض.
- **فكّر في شرائه.** تنفذ منتجات جدران حماية المستودعات وفهارس المصادر المفتوحة المنتقاة كثيرًا من هذا. وازن تكلفتها مقابل تشغيل عمليتك.
- **اختبر بعينات معروفة السوء.** احتفظ بمجموعة صغيرة من الأدوات المخفقة عمدًا (تجزئة خاطئة، ونصوص تثبيت، وثغرة حرجة معروفة) ومررها عبر الحجر بانتظام لإثبات أن الفحوص لا تزال تحجب.

## استخدامات معروفة

- يوثق Azure Architecture Center من Microsoft النمط لصور الحاويات، والحزم، ووحدات البنية التحتية كشيفرة، وصور أنظمة التشغيل.
- يوصي Secure Supply Chain Consumption Framework (S2C2F)، الذي يُصان الآن تحت Open Source Security Foundation (OpenSSF)، باستيعاب الاعتماديات مفتوحة المصدر عبر مرايا داخلية ومسحها قبل الاستخدام.
- يستطيع منتج جدار حماية المستودع من Sonatype حجر المكوّنات مفتوحة المصدر التي تنتهك السياسة قبل أن تبلغ مدير المستودع.
- تحجر منتجات أمان البريد الإلكتروني الرسائل المشبوهة للمراجعة قبل التسليم، وهو تطبيق أقدم للفكرة نفسها.

## أنماط ذات صلة

- [حارس البوابة](../حارس-البوابة/): يتحقق من طلبات وقت التشغيل ويعقّمها عند الحافة؛ ويتحقق الحجر من أدوات البرمجيات قبل دخولها البناء.
- [الدفاع المتعمق](../الدفاع-المتعمق/): الحجر طبقة واحدة، يتبعها المسح المستمر وضوابط وقت التشغيل.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): لا يستهلك إلا الأدوات الموثوقة ويضيف فحوصه قبل الإصدار.
- [السياسة كشيفرة](../السياسة-كشيفرة/): يعبّر عن قواعد التحقق فتكون مُصدَرة، ومراجعة، وقابلة للاختبار.
- [صندوق الرمل](../صندوق-الرمل/): البيئة المعزولة للفحوص التي يجب أن تنفّذ أداة.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): النظير الداخلي، يُبقي أدواتك دون تغيير من البناء إلى الإنتاج.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): الموقف الأوسع بعدم الوثوق أبدًا بمُدخل بسبب مصدره.

## المراجع وقراءات إضافية

- Microsoft، «Quarantine pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/quarantine>
- Microsoft، «Gatekeeper pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- OpenSSF، «Secure Supply Chain Consumption Framework (S2C2F)». <https://github.com/ossf/s2c2f>
- OpenSSF، «SLSA: Supply-chain Levels for Software Artifacts». <https://slsa.dev/>
- National Institute of Standards and Technology، *Cybersecurity Supply Chain Risk Management Practices for Systems and Organizations*، NIST Special Publication 800-161 Revision 1، 2022.
- National Institute of Standards and Technology، *Secure Software Development Framework (SSDF) Version 1.1*، NIST Special Publication 800-218، 2022.
- Marc Ohm وHenrik Plate وArnold Sykosch وMichael Meier، «Backstabber's Knife Collection: A Review of Open Source Software Supply Chain Attacks»، DIMVA 2020، Springer، 2020.
- ويكيبيديا، «Supply chain attack». <https://en.wikipedia.org/wiki/Supply_chain_attack>
