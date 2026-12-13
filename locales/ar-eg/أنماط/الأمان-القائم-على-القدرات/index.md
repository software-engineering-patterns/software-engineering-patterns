---
title: الأمان القائم على القدرات
slug: الأمان-القائم-على-القدرات
category: security
kind: pattern
summary: امنح السلطة بتوزيع مراجع غير قابلة للتزوير تسمّي موردًا وتحمل حق استخدامه معًا، بدلًا من فحص الهويات مقابل قوائم الوصول.
aliases:
  - الأمان القائم على القدرات
  - القدرات
  - نموذج قدرات الكائنات
  - Capability-Based Security
  - Capabilities
  - Object-capability model
  - Ocap
tags:
  - authorization
  - access-control
  - least-privilege
  - operating-systems
related:
  - مبدأ-أقل-الامتيازات
  - مفتاح-الخادم
  - صندوق-الرمل
  - رمز-الوصول
  - الوكيل
  - حقن-التبعيات
  - التفويض-المفوَّض
  - التحكم-في-الوصول-القائم-على-العلاقات
---
# الأمان القائم على القدرات

## ملخص

في الأمان القائم على القدرات، القدرة رمز غير قابل للتزوير يسمّي موردًا ويمنح حقوقًا محددة عليه معًا. لا يستطيع الكود التصرف إلا فيما يحمل قدرات له، ولا يحصل على القدرات إلا بالإنشاء، أو بإعطائها له عند البناء، أو بتلقيها في رسالة. لا يوجد فضاء أسماء عام للوصول إليه ولا فحص «من يسأل؟» عند المورد: الحيازة هي السلطة. وتعود الفكرة إلى Dennis وVan Horn عام 1966 وطوّرها Mark S. Miller وآخرون إلى نموذج قدرات الكائنات.

## أسماء أخرى

القدرات (Capabilities)، و[نموذج قدرات الكائنات](https://en.wikipedia.org/wiki/Object-capability_model) (ocap)، والعنونة القائمة على القدرات. وواصفات الملفات في Unix، ومقابض Fuchsia، وعناوين URL الموقعة قدرات يومية، حتى حين لا يسمّيها أحد كذلك.

## الغرض

جعل السلطة التي يحملها كل مكوّن صريحة، ودنيا، وقابلة للتتبع بربطها بمراجع تُمرر عمدًا، حتى لا يستطيع مكوّن إساءة استخدام سلطة لم يُعطها قط ولا يمكن خداعه لاستخدام السلطة نيابة عن شخص آخر.

## المشكلة

تعمل خدمة طباعة في شبكة مكتب بصلاحية الكتابة إلى مجلد الفوترة، لأنها تلحق سطرًا بـ`/billing/usage.log` لكل مهمة. ويقدم المستخدمون مهامًا بمسار مخرج لتقرير مهمة اختياري. يقدم مستخدم مهمة مسار تقريرها `/billing/usage.log`. لا تفحص خدمة الطباعة شيئًا خاصًا: لديها صلاحية الكتابة هناك، فينجح الفتح، وقد كتب المستخدم للتو تقرير مهمة فوق سجلات الفوترة.

هذه [مشكلة النائب المرتبك](https://en.wikipedia.org/wiki/Confused_deputy_problem)، التي وصفها Norm Hardy عام 1988 عن خدمة مترجم بهذا العيب بالضبط. يحمل النائب سلطة من مصدرين (سلطته الخاصة، للفوترة، وسلطة المستخدم، للتقرير) ولا يستطيع النظام معرفة أيهما قصد استخدامه، لأن التحكم في الوصول ينظر إلى من هي العملية، لا لماذا تفتح ملفًا. ويسأل كل فحص لقائمة التحكم في الوصول «هل هذا الفاعل مسموح؟»، والنائب مسموح دائمًا.

يظهر النمط نفسه في الكود الحديث. يجلب جالب صور من جانب الخادم ذو وصول إلى الشبكة الداخلية عنوان URL قدمه مستخدم، فيتبين أنه نقطة نهاية البيانات الوصفية السحابية. وتقرأ إضافة بناء أُعطيت وصول العملية الكامل إلى نظام الملفات `~/.ssh`. وتستطيع اعتمادية npm من طرف ثالث، مستوردة لتنسيق التواريخ، فتح مقابس وقراءة متغيرات البيئة لأن كل شيء في العملية يتشارك مجمّعًا واحدًا من [السلطة المحيطة](https://en.wikipedia.org/wiki/Ambient_authority).

## السياق والقوى المؤثرة

- **أقل الامتيازات بحبيبية دقيقة.** ينبغي ألا يملك كل مكوّن، بل كل استدعاء، إلا السلطة التي يحتاجها (انظر [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/)).
- **السلطة المحيطة مريحة.** أنظمة الملفات العامة، والوصول الشبكي العام، والعملاء المفردون سهلة الاستخدام وتعطي كل سطر كود كل قوة العملية.
- **ينبغي أن يكون التفويض سهلًا وضيقًا.** ينبغي ألا يتطلب منح متعاون وصولًا إلى ملف واحد مسؤولًا أو دورًا جديدًا.
- **التسمية والسلطة متلازمتان.** حين يقول طلب أي كائن يتصرف فيه ويعتمد منفصلًا على هوية المستدعي للإذن، يمكن توجيه نائب إلى الكائن الخاطئ.
- **الإلغاء.** يمكن نسخ القدرات وتمريرها؛ واستعادتها تتطلب تصميمًا.
- **تدقيق «من يستطيع الوصول إلى X؟»** أصعب حين تتدفق السلطة عبر المراجع بدلًا من الجلوس في قائمة مركزية.

## الحل

استبدل «افحص هوية المستدعي مقابل قائمة» بـ«يجب أن يقدم المستدعي مرجعًا يحمل الحق أصلًا». وقواعد نموذج قدرات الكائنات، كما لخصها Miller:

- **مراجع غير قابلة للتزوير.** لا يمكن تخمين القدرة، أو بناؤها من عدد صحيح، أو تحويلها من نوع آخر. وفي لغة آمنة الذاكرة، مرجع الكائن واحد منها. وعبر الشبكة، القدرة رمز غير قابل للتخمين أو موقع تشفيريًا.
- **الاتصال يولّد الاتصال.** لا يستطيع مكوّن الحصول على قدرة إلا بإنشاء الكائن، أو تلقيها عند البناء (هِبته)، أو تلقيها في رسالة، أو كونه الكائن نفسه. لا بحث عام.
- **لا سلطة محيطة.** لا شيء في البيئة (نظام الملفات العام، والشبكة العامة) قابل للبلوغ دون قدرة.
- **التخفيف.** تستطيع تغليف قدرة في كائن آخر يكشف عمليات أقل (للقراءة فقط)، أو نطاقًا أضيق (مجلد واحد)، أو حدًا زمنيًا، وتوزيع الغلاف.
- **الإلغاء بالتوسيط.** وزّع مُمرِّرًا (أمينًا) بدلًا من الكائن الحقيقي؛ وتعطيل الممرر يلغي كل نسخة.

المشاركون:

- **المورد**: الكائن، أو الملف، أو الخدمة المحمية.
- **القدرة**: مرجع يسمّي المورد ويحمل حقوقًا عليه.
- **الحامل**: كود يحوز القدرة ويستطيع استدعاءها أو تمريرها.
- **المخفِّف**: غلاف يكشف مجموعة فرعية من سلطة قدرة.
- **الأمين**: ممرر قابل للإلغاء يستطيع المانح تعطيله.
- **صندوق القوة أو جذر التركيب**: الكود الموثوق الذي ينشئ القدرات ويوصلها بالمكوّنات عند البدء، مثل حاوية [حقن التبعيات](../حقن-التبعيات/).

## البنية

```mermaid
flowchart LR
    Root[Composition root holds full authority] -->|creates| Store[(Document store)]
    Root -->|attenuates| RO[Read-only view of /reports]
    Root -->|wraps in| CT[Revocable caretaker]
    RO --> CT
    CT -->|passed at construction| Plugin[Report renderer plugin]
    Root -->|passes own billing log capability| Printer[Print service]
    User[User request] -->|passes capability to output file| Printer
    Root -.->|revoke| CT
```

لا يبدأ بسلطة واسعة إلا جذر التركيب. ينشئ عرضًا ضيقًا، للقراءة فقط، وقابلًا للإلغاء للإضافة غير الموثوقة، التي لا تستطيع تسمية أي شيء آخر. وتتلقى خدمة الطباعة قدرة سجل الفوترة من الجذر وتتلقى قدرة ملف المخرج من المستخدم، فلم تعد ترتبك بشأن أي سلطة تستخدم: تكتب التقرير عبر المرجع الذي سلّمه المستخدم، ولا يستطيع المستخدم تسليمها مرجعًا إلى سجل الفوترة لأنه لم يملك واحدًا قط.

## مثال

مراجع كائنات TypeScript قدرات ضمن حدود ما تفرضه اللغة. يبني هذا المثال طبقة قدرات صغيرة لخدمة تقارير: قدرة مخزن ملفات، وعرض مجلد مخفف للقراءة فقط، وأمين قابل للإلغاء، وخدمة طباعة لا يمكن إرباكها.

```typescript
export interface ReadableFile {
  readonly name: string;
  read(): Promise<string>;
}

export interface WritableFile extends ReadableFile {
  write(content: string): Promise<void>;
  append(content: string): Promise<void>;
}

export interface Directory {
  list(): Promise<string[]>;
  open(name: string): Promise<WritableFile>;
}

export interface ReadOnlyDirectory {
  list(): Promise<string[]>;
  open(name: string): Promise<ReadableFile>;
}

// The root capability: an in-memory store standing in for a real file system.
export class InMemoryDirectory implements Directory {
  readonly #files = new Map<string, string>();

  async list(): Promise<string[]> {
    return [...this.#files.keys()];
  }

  async open(name: string): Promise<WritableFile> {
    if (name.includes("/") || name.includes("..")) throw new Error("Names are relative to this directory");
    const files = this.#files;
    if (!files.has(name)) files.set(name, "");
    return {
      name,
      read: async () => files.get(name) ?? "",
      write: async (content) => void files.set(name, content),
      append: async (content) => void files.set(name, (files.get(name) ?? "") + content),
    };
  }
}

// Attenuation: expose only reading. The wrapper never leaks the writable object.
export function readOnly(dir: Directory): ReadOnlyDirectory {
  return Object.freeze({
    list: () => dir.list(),
    open: async (name: string): Promise<ReadableFile> => {
      const file = await dir.open(name);
      return Object.freeze({ name: file.name, read: () => file.read() });
    },
  });
}

// Revocation: a caretaker forwards calls until its owner revokes it.
export function revocable(dir: ReadOnlyDirectory): { capability: ReadOnlyDirectory; revoke: () => void } {
  let target: ReadOnlyDirectory | null = dir;
  const live = (): ReadOnlyDirectory => {
    if (!target) throw new Error("Capability revoked");
    return target;
  };
  return {
    capability: Object.freeze({
      list: () => live().list(),
      open: (name: string) => live().open(name),
    }),
    revoke: () => {
      target = null;
    },
  };
}
```

الآن المكوّنات. تحمل خدمة الطباعة قدرة فوترتها الخاصة وتتلقى وجهة التقرير قدرةً، لا مسارًا أبدًا. ولا تتلقى الإضافة إلا ما تحتاجه.

```typescript
interface PrintJob {
  jobId: string;
  pages: number;
  reportTo?: WritableFile; // the requester's capability, not a path string
}

export class PrintService {
  constructor(private readonly billingLog: WritableFile) {}

  async print(job: PrintJob): Promise<void> {
    // ...send pages to the printer
    await this.billingLog.append(`${new Date().toISOString()} ${job.jobId} ${job.pages}\n`);
    await job.reportTo?.write(`Job ${job.jobId} printed ${job.pages} pages\n`);
  }
}

export class ReportRendererPlugin {
  constructor(private readonly reports: ReadOnlyDirectory) {}

  async renderIndex(): Promise<string> {
    const names = await this.reports.list();
    return names.map((n) => `<li>${n}</li>`).join("");
  }
}

// Composition root: the only place that holds broad authority.
const billingDir = new InMemoryDirectory();
const reportsDir = new InMemoryDirectory();
const userHome = new InMemoryDirectory();

const printer = new PrintService(await billingDir.open("usage.log"));
const { capability: pluginView, revoke: revokePlugin } = revocable(readOnly(reportsDir));
const plugin = new ReportRendererPlugin(pluginView);

// A user can only pass a capability they hold, such as a file in their own home directory.
await printer.print({ jobId: "job-311", pages: 12, reportTo: await userHome.open("job-311.txt") });

console.log(await plugin.renderIndex());
revokePlugin(); // the plugin is being uninstalled
await plugin.renderIndex().catch((e: Error) => console.warn(e.message)); // "Capability revoked"
```

مجلد الفوترة غير قابل للبلوغ من أي طلب مستخدم، فلا يستطيع طلب تسميته. وتمنع حقول الأصناف الخاصة (`#files`) والأغلفة المجمدة الحاملين من الالتفاف حول مخفف إلى الكائن بداخله. لكن الضمان بقوة حدود اللغة فقط: تستطيع أي وحدة في عملية Node.js نفسها `import` وحدة `fs` وتجاوز كل هذا. ويُحتاج JavaScript المقوّى (SES وواجهته `Compartment`)، أو WebAssembly مع WASI، أو عزل العمليات لإزالة تلك السلطة المحيطة.

## متى تستخدمه

- حين تشغّل كودًا غير موثوق أو شبه موثوق (الإضافات، والامتدادات، واعتماديات الأطراف الثالثة، وسكربتات المستخدمين) وتريد إعطاءه الموارد التي يحتاجها بالضبط.
- حين تتصرف خدمة نيابة عن مستدعين بسلطة خاصة بها، وهجمات النائب المرتبك خطر (تزوير الطلبات من جانب الخادم، واجتياز المسارات إلى مواقع مميّزة).
- حين يحتاج المستخدمون تفويض الوصول إلى كائن محدد واحد بسهولة، كما مع روابط المشاركة، وعناوين الرفع الموقعة مسبقًا، أو تمرير واصفات الملفات.
- حين تصمم نظام تشغيل، أو بيئة تشغيل، أو صندوق رمل، حيث تعطي القدرات نواة أمن صغيرة قابلة للتحليل.
- حين تريد أقل الامتيازات معبرًا عنه في بنية الكود، حتى توثّق معاملات المُنشئ بالضبط ما يستطيع مكوّن التأثير فيه.

## متى لا تستخدمه

- حين يجب أن يجيب المسؤولون عن «من يستطيع الوصول إلى هذا المورد؟» من قائمة مركزية، ويتطلب الامتثال ذلك. تجعل القدرات ذلك السؤال صعبًا؛ استخدم [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/) أو [التحكم في الوصول القائم على العلاقات](../التحكم-في-الوصول-القائم-على-العلاقات/)، وربما اصكك القدرات من قراراتهما.
- حين لا تستطيع منصتك منع التزوير أو الوصول المحيط (يستطيع أي كود فتح أي ملف أو مقبس). انضباط القدرات في تلك البيئة عرف مفيد، لا حد مفروض.
- حين تحتاج إلغاءً فوريًا ومضمونًا لكل نسخة من رمز حامل عبر شبكة، ولا تستطيع إضافة توسيط. تبقى القدرات المسربة صالحة حتى تنتهي.
- حين تعتمد قواعد الوصول بشدة على السياق وقت الاستخدام (وقت اليوم، ووضع الجهاز). يقيّم [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/) ذلك لكل طلب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل مشكلات النائب المرتبك بربط التسمية بالسلطة | يصعب الإجابة عن «من يستطيع الوصول إلى X؟» دون تتبع كل مرجع |
| ينبثق أقل الامتيازات من بنية الكود ومعاملات المُنشئ | يتطلب منصة تمنع التزوير وتزيل السلطة المحيطة |
| التفويض سهل: مرر المرجع، أو غلافًا مخففًا | يحتاج الإلغاء توسيطًا متعمدًا (أمناء، وانتهاء) |
| يتركب جيدًا: تحصل المكوّنات غير الموثوقة على ما تُسلّمه بالضبط | القدرات الشبكية المسربة (الرموز، وعناوين URL) قابلة للاستخدام من أي حامل |
| قاعدة موثوقة صغيرة قابلة للتحليل في أنظمة التشغيل وبيئات التشغيل | غير مألوف لفرق كثيرة، وتفترض الواجهات البرمجية القائمة الوصول المحيط |

التوتر المحوري بين التفويض اللامركزي والإشراف المركزي. تجعل القدرات سهلًا وآمنًا للمكوّنات والمستخدمين مشاركة ما يقصدونه بالضبط، دون مسؤول في الحلقة، وتلك الحرية نفسها تعني أن لا جدول مركزي يسرد من يحمل ماذا. وعادةً ما ترصّ الأنظمة التي تحتاج الاثنين بعضهما: تقرر سياسة مركزية (الأدوار، والعلاقات) من يجوز له الحصول على قدرة، وتحمل القدرات ذلك القرار إلى نقطة الاستخدام، بأعمار قصيرة وأمناء للإلغاء.

## ملاحظات التنفيذ

- **تحتاج القدرات الشبكية عشوائية أو تواقيع.** استخدم 128 بتًا على الأقل من العشوائية للرموز المعتمة، أو وقّع القدرات بانتهاء والحقوق الدقيقة (كما تفعل عناوين URL الموقعة في [مفتاح الخادم](../مفتاح-الخادم/)). لا تستخدم المعرّفات التسلسلية أبدًا.
- **لا تسرّب عبر عناوين URL بإهمال.** تنتهي عناوين القدرات في السجلات، وتاريخ المتصفح، وترويسات `Referer`. أبقِ الأعمار قصيرة واضبط سياسة مُحيل مقيدة.
- **مرر القدرات، لا الأسماء.** الواجهات البرمجية التي تقبل سلسلة مسار وتفتحها بسلطة الخدمة الخاصة تعيد إنشاء النائب المرتبك. اقبل مقبضًا مفتوحًا، أو عميلًا محصورًا، أو رمزًا بدلًا من ذلك.
- **خفّف عند الحد.** سلّم الكود غير الموثوق عروضًا للقراءة فقط، أو لمجلد واحد، أو محدودة المعدل، أو محدودة الزمن، مبنية كائنات [الوكيل](../الوكيل/) لا تكشف الكائن الأساسي.
- **خطط للإلغاء مسبقًا** بالأمناء أو الانتهاء؛ فلا يمكن إضافته إلى المراجع الخام لاحقًا.
- **استخدم فرض المنصة.** في Node.js، مراجع الكائنات عرف، لأن أي وحدة تستطيع استيراد `fs`. وتأتي الحدود الحقيقية من حجرات JavaScript المقوّى، أو WASI، أو عمليات منفصلة بواصفات ملفات ممررة، أو [صندوق الرمل](../صندوق-الرمل/).
- **اختبر السلطة، لا السلوك فقط.** أكّد في الاختبارات أن مكوّنًا مبنيًا بعرض للقراءة فقط ليس له دالة تكتب، وأن الأمناء الملغين يرمون استثناءً.

## استخدامات معروفة

- واصفات الملفات في Unix قدرات: بمجرد فتحها، يمكن تمرير الواصف بين العمليات عبر مقابس نطاق Unix (`SCM_RIGHTS`) واستخدامه دون فحوص مسار إضافية.
- يضيف Capsicum، في FreeBSD، وضع القدرات وحقوقًا دقيقة على واصفات الملفات لوضع التطبيقات في صناديق رمل.
- تتحكم النواة المصغرة seL4 ونظاما KeyKOS وEROS في كل وصول عبر القدرات.
- تمثّل نواة Zircon في Fuchsia كل وصول إلى كائنات النواة مقابضَ بحقوق يمكن تقليصها عند النسخ.
- تعطي واجهة نظام WebAssembly (WASI) الوحدات فقط المجلدات والمقابس التي يفتحها المضيف لها مسبقًا.
- يطبق JavaScript المقوّى (SES) ولغة البرمجة E نموذج قدرات الكائنات على لغات البرمجة.
- عناوين URL الموقعة مسبقًا في Amazon S3 وتواقيع الوصول المشترك في Azure Storage قدرات شبكية لكائنات منفردة.

## أنماط ذات صلة

- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): تجعل القدرات أقل الامتيازات الافتراضي بالبناء.
- [مفتاح الخادم](../مفتاح-الخادم/): عنوان URL الموقع والمحصور والمنتهي قدرة شبكية لكائن تخزين واحد.
- [صندوق الرمل](../صندوق-الرمل/): العزل الذي يزيل السلطة المحيطة فتصبح القدرات المسار الوحيد إلى الموارد.
- [رمز الوصول](../رمز-الوصول/): رمز الحامل المحصور قدرة لواجهة برمجية؛ وتنطبق مخاوف التسرب والإلغاء نفسها.
- [الوكيل](../الوكيل/): المخففات والأمناء وكلاء حماية.
- [حقن التبعيات](../حقن-التبعيات/): تمرير المتعاونين عبر المُنشئات قاعدة الهبة في نموذج قدرات الكائنات مطبقة على التصميم.
- [التفويض المفوَّض](../التفويض-المفوَّض/): تصك منح OAuth رموزًا شبيهة بالقدرات من سلطة المستخدم.
- [التحكم في الوصول القائم على العلاقات](../التحكم-في-الوصول-القائم-على-العلاقات/): البديل القائم على القوائم؛ يُبحث عن السلطة مركزيًا بدلًا من حملها.

## المراجع وقراءات إضافية

- Jack B. Dennis وEarl C. Van Horn، «Programming Semantics for Multiprogrammed Computations»، *Communications of the ACM*، المجلد 9، العدد 3، 1966. <https://doi.org/10.1145/365230.365252>
- Norm Hardy، «The Confused Deputy (or why capabilities might have been invented)»، *ACM SIGOPS Operating Systems Review*، المجلد 22، العدد 4، 1988. <https://doi.org/10.1145/54289.871709>
- Mark S. Miller، «Robust Composition: Towards a Unified Approach to Access Control and Concurrency Control»، أطروحة دكتوراه، Johns Hopkins University، 2006. <http://www.erights.org/talks/thesis/>
- Mark S. Miller وKa-Ping Yee وJonathan Shapiro، «Capability Myths Demolished»، Technical Report SRL2003-02، Johns Hopkins University Systems Research Laboratory، 2003.
- Robert N. M. Watson وJonathan Anderson وBen Laurie وKris Kennaway، «Capsicum: Practical Capabilities for UNIX»، 19th USENIX Security Symposium، 2010. <https://www.usenix.org/legacy/event/sec10/tech/full_papers/Watson.pdf>
- Henry M. Levy، *Capability-Based Computer Systems*، Digital Press، 1984.
- توثيق Fuchsia، «Handles». <https://fuchsia.dev/fuchsia-src/concepts/kernel/handles>
- WebAssembly System Interface. <https://wasi.dev/>
- ويكيبيديا، «Capability-based security». <https://en.wikipedia.org/wiki/Capability-based_security>
