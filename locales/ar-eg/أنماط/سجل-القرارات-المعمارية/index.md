---
title: سجل القرارات المعمارية
slug: سجل-القرارات-المعمارية
category: organizational
kind: pattern
summary: وثيقة قصيرة مرقمة غير قابلة للتغيير تسجّل قرارًا معماريًا مهمًا واحدًا مع سياقه وعواقبه.
aliases:
  - سجل القرارات المعمارية
  - سجل القرارات المعمارية الخفيف
  - سجل القرارات
  - Architecture Decision Record
  - ADR
  - Lightweight Architecture Decision Record
  - Decision Log
tags:
  - architecture
  - documentation
  - decision-making
  - knowledge-sharing
related:
  - عملية-طلب-التعليقات
  - دالة-اللياقة-المعمارية
  - المعماري-يُنفّذ-أيضًا
  - مراجعة-الشيفرة
  - قانون-كونواي
  - تدفق-الحمم
  - شلل-التحليل
---
# سجل القرارات المعمارية

## ملخص

سجل القرارات المعمارية (ADR) ملف نصي قصير يلتقط قرارًا واحدًا ذا أهمية معمارية: السياق الذي فرضه، والخيار المتخذ، والعواقب التي تتبعه. وتُرقّم سجلات القرارات المعمارية، وتُحفظ في التحكم بالإصدارات بجانب الكود، ولا يُعاد كتابتها أبدًا بعد قبولها؛ بل يحل قرار لاحق محل قرار سابق. ومعًا تشكّل سجل قرارات يشرح لماذا يبدو النظام على ما هو عليه.

## أسماء أخرى

ADR، وسجل القرارات المعمارية الخفيف (Lightweight Architecture Decision Record)، وسجل القرارات (Decision Log، للمجموعة). وقد سمّى Michael Nygard الصيغة في تدوينته عام 2011 «Documenting Architecture Decisions».

## الغرض

حفظ المنطق وراء خيارات التصميم المهمة حتى يستطيع المطورون مستقبلًا فهمها، أو احترامها، أو مراجعتها عمدًا، دون الاعتماد على ذاكرة من صادف وجوده في الغرفة.

## المشكلة

ينضم مهندس جديد، Sam، إلى فريق مدفوعات. وفي أسبوعه الأول يلاحظ Sam أن خدمة الدفتر تكتب كل تغيير في الرصيد حدثًا للإضافة فقط بدلًا من تحديث عمود رصيد. ويبدو ذلك مفرط التعقيد. ويجد أيضًا أن الخدمة تتحدث مع نظام الاحتيال عبر طابور رسائل، رغم أن استدعاء HTTP متزامنًا سيكون أبسط، وأن كل المبالغ المالية أعداد صحيحة بالوحدات الصغرى لا أعداد عشرية.

يواجه Sam خيارًا يواجهه كل مطور في قاعدة كود قديمة. يستطيع قبول هذه القرارات عمياء، وهو ما يعني أنه لا يستطيع أن يعرف متى تتوقف عن أن تكون صحيحة. أو يستطيع تغييرها، وهو ما يخاطر بإلغاء شيء فُعل لسبب لم يكتبه أحد. فيسأل من حوله. الشخص الذي اختار مصدرية الأحداث غادر قبل عامين. ويتذكر أحدهم «شيئًا عن التدقيق». وتصف صفحة الويكي عن تكامل الاحتيال تصميمًا تُخلي عنه قبل الإطلاق.

يقضي الفريق أسبوعًا في إعادة اكتشاف متطلب تنظيمي لمسار تدقيق غير قابل للتغيير كان التصميم الأصلي قد عالجه تمامًا. لم يكن في القرارات خطأ. ما كان مفقودًا هو منطقها، ملتقطًا قريبًا من الكود، بصيغة تدوم.

## السياق والقوى المؤثرة

- **القرارات تعيش أطول من صانعيها.** ينتقل الناس بين الفرق؛ ويبقى الكود الذي شكّلوه.
- **السياق هو ما يجعل القرار صحيحًا.** الخيار نفسه قد يكون حكيمًا تحت مجموعة قيود وأحمق تحت أخرى، فيجب تسجيل القيود بجانبه.
- **الوثائق الكبيرة تتعفن.** وثائق المعمارية الشاملة مكلفة الكتابة ونادرًا ما تُحدّث.
- **المطورون يقرؤون الكود، لا الويكي.** التوثيق المخزن بعيدًا عن الكود يُكتشف متأخرًا أو لا يُكتشف أبدًا.
- **القرارات تتغير.** تحتاج طريقة لمراجعتها دون محو التاريخ.
- **الكتابة تأخذ وقتًا.** الصيغة التي تبدو ثقيلة ستُتخطى تحت الضغط.

## الحل

لكل [قرار ذي أهمية معمارية](https://en.wikipedia.org/wiki/Architectural_decision)، اكتب ملف Markdown قصيرًا واحدًا وأودعه في المستودع، عادةً في `docs/adr/` أو `docs/decisions/`. ورقّم الملفات تسلسليًا. ولقالب Nygard الأصلي خمسة أجزاء:

- **العنوان**: عبارة اسمية قصيرة، مثل «استخدام مصدرية الأحداث للدفتر».
- **الحالة**: مقترح، أو مقبول، أو مهمل، أو مستبدل (مع رابط إلى السجل المستبدِل).
- **السياق**: القوى المؤثرة، بما فيها القيود التقنية، والتنظيمية، والمؤسسية، مكتوبة بحياد.
- **القرار**: ما سيفعله الفريق، بصيغة المبني للمعلوم («سنفعل ...»).
- **العواقب**: ما يصبح أسهل وأصعب نتيجة لذلك، بما فيها السلبيات.

حالما يُقبل سجل، عامله غير قابل للتغيير. وإن تغيّر القرار، اكتب سجلًا جديدًا يحل محل القديم، وحدّث سطر الحالة في القديم فقط. فتُقرأ المجموعة حينئذ كسجل سفينة: تستطيع تتبع كيف تطورت المعمارية ولماذا.

المشاركون:

- **سجل القرار**: ملف واحد لكل قرار، قصير بما يكفي لقراءته في دقائق.
- **سجل القرارات**: المجموعة المرقمة، عادةً مع فهرس.
- **الكاتب**: الشخص أو الزوج الذي يقترح القرار؛ وكثيرًا من يقوم بالعمل، لا المعماري فقط.
- **المراجعون**: المتأثرون، الذين يعلّقون عبر تدفق [مراجعة الشيفرة](../مراجعة-الشيفرة/) نفسه الذي يستخدمه الفريق للكود.

نمت عدة قوالب من أصل Nygard. يضيف MADR (Markdown Any Decision Records) الخيارات المدروسة ومحركات القرار صراحة. ويضيف غيره تاريخًا، ومتخذي القرار، وروابط إلى السجلات ذات الصلة. اختر واحدًا وأبقه قصيرًا.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Proposed: author opens pull request
    Proposed --> Accepted: reviewers agree, PR merged
    Proposed --> Rejected: team declines
    Accepted --> Deprecated: no longer relevant
    Accepted --> Superseded: newer ADR replaces it
    Superseded --> [*]
    Deprecated --> [*]
    Rejected --> [*]
```

يبدأ سجل القرار المعماري مقترحًا في طلب سحب. ودمجه بحالة Accepted يجعله جزءًا من السجل. ولاحقًا، قد يحل محله سجل جديد؛ ويبقى القديم في مكانه، معلَّمًا Superseded ومرتبطًا بالأمام. والمقترحات المرفوضة تستحق الحفظ أيضًا، لأنها تجيب عن السؤال المتكرر «هل فكر أحد في X؟»

## مثال

يبدو السجل المعتاد هكذا:

```markdown
# 7. Store monetary amounts as integer minor units

Date: 2026-03-04

## Status

Accepted

## Context

We handle EUR, USD, and JPY. Floating-point arithmetic produced rounding
errors in refund calculations (incident 2026-02-17). Our database and
the card processor both accept integer minor units.

## Decision

We will represent every monetary amount as an integer number of minor
units plus an ISO 4217 currency code. We will not use floating-point
types for money anywhere in the ledger or its APIs.

## Consequences

Arithmetic is exact. Each currency's minor-unit exponent must be known
(JPY has none). Display code must format amounts explicitly. Existing
API clients sending decimals need a migration window.
```

تضيف الفرق عادةً أدوات صغيرة حتى يكون إنشاء السجلات واستبدالها أمرًا تافهًا. وتنشئ أداة سطر الأوامر هذه بلغة TypeScript سجل القرار المرقم التالي وتعلّم سجلًا أقدم مستبدلًا، مع إبقاء الروابط في الاتجاهين.

```typescript
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const ADR_DIR = "docs/adr";

interface AdrFile {
  number: number;
  fileName: string;
}

function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function listAdrs(): Promise<AdrFile[]> {
  await mkdir(ADR_DIR, { recursive: true });
  const names = await readdir(ADR_DIR);
  return names
    .map((fileName) => ({ fileName, match: /^(\d{4})-.*\.md$/.exec(fileName) }))
    .filter((f): f is { fileName: string; match: RegExpExecArray } => f.match !== null)
    .map(({ fileName, match }) => ({ number: Number(match[1]), fileName }))
    .sort((a, b) => a.number - b.number);
}

function template(n: number, title: string, supersedes?: AdrFile): string {
  const today = new Date().toISOString().slice(0, 10);
  const link = supersedes ? `\n\nSupersedes [ADR ${supersedes.number}](${supersedes.fileName})` : "";
  return [
    `# ${n}. ${title}`,
    `Date: ${today}`,
    `## Status\n\nProposed${link}`,
    "## Context\n\nTODO: the forces at play.",
    "## Decision\n\nWe will ...",
    "## Consequences\n\nTODO: what becomes easier and harder.",
  ].join("\n\n") + "\n";
}

async function markSuperseded(old: AdrFile, replacement: AdrFile): Promise<void> {
  const file = path.join(ADR_DIR, old.fileName);
  const text = await readFile(file, "utf8");
  const updated = text.replace(
    /## Status\n\n[^\n]+/,
    `## Status\n\nSuperseded by [ADR ${replacement.number}](${replacement.fileName})`,
  );
  if (updated === text) throw new Error(`No status section found in ${old.fileName}`);
  await writeFile(file, updated);
}

export async function newAdr(title: string, supersedesNumber?: number): Promise<string> {
  const existing = await listAdrs();
  const n = (existing.at(-1)?.number ?? 0) + 1;
  const created: AdrFile = { number: n, fileName: `${String(n).padStart(4, "0")}-${slugify(title)}.md` };

  const old = supersedesNumber === undefined ? undefined : existing.find((a) => a.number === supersedesNumber);
  if (supersedesNumber !== undefined && !old) throw new Error(`ADR ${supersedesNumber} does not exist`);

  await writeFile(path.join(ADR_DIR, created.fileName), template(n, title, old));
  if (old) await markSuperseded(old, created);
  return created.fileName;
}

// Usage: npx tsx adr.ts "Publish ledger events through a transactional outbox" 3
const [title, supersedes] = process.argv.slice(2);
if (!title) {
  console.error('Usage: adr "<title>" [supersedes-number]');
  process.exit(1);
}
console.log(await newAdr(title, supersedes ? Number(supersedes) : undefined));
```

تفعل الأداة ثلاثة أشياء مهمة: لا تعيد استخدام رقم أبدًا، ولا تحذف متن سجل مقبول أو تعيد كتابته أبدًا، وتبقي روابط الاستبدال ثنائية الاتجاه حتى يُرسل القارئ الذي يهبط على سجل قديم إلى السجل الحالي.

## متى تستخدمه

- يصعب عكس القرار: قاعدة بيانات، أو أسلوب مراسلة، أو حد خدمة، أو مخطط مصادقة، أو اصطلاح واجهة برمجية عامة.
- يواصل الفريق إعادة الجدال في السؤال نفسه، أو يواصل القادمون الجدد السؤال «لماذا هو هكذا؟»
- يتنقل الناس بين الفرق كثيرًا، أو سيصون النظامَ أشخاص لم يبنوه.
- تحتاج مسار تدقيق لمنطق التصميم من أجل الامتثال أو المراجعة الأمنية.
- اتُخذ قرار عبر [عملية طلب التعليقات](../عملية-طلب-التعليقات/) وتريد سجلًا موجزًا متينًا للنتيجة.

## متى لا تستخدمه

- الخيار سهل العكس ومحلي، مثل اسم دالة مساعدة أو مكتبة مستخدمة داخل وحدة واحدة. ويكفي تعليق في الكود.
- القرار مرمّز ومشروح أصلًا بمعيار مفهوم على نطاق واسع أو إعداد افتراضي لإطار عمل يتبعه الفريق ببساطة.
- سيكتب الفريق سجلات القرارات فقط لإرضاء قائمة تحقق إجرائية، منتجًا نصوصًا جاهزة لا يقرؤها أحد. أصلح الحافز أولًا.
- ما زلت تستكشف ولم تقرر شيئًا. نفّذ [استكشافًا سريعًا](../الاستكشاف-السريع/) أولًا؛ وسجّل القرار حين يوجد.
- «القرار» في الحقيقة نقاش تصميم طويل بأسئلة مفتوحة كثيرة. استخدم طلب تعليقات (RFC) أو وثيقة تصميم للنقاش، ثم استخلص سجل قرار.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| رخيص الكتابة: صفحة واحدة، نص عادي، في المستودع | جيد فقط بقدر الانضباط في كتابته وقت القرار |
| يعيش بجانب الكود ويُدار إصداره معه | سجلات القرارات بأثر رجعي تعيد بناء السياق بشكل ناقص |
| يُحفظ التاريخ عبر الاستبدال، لا يُكتب فوقه | يصعب التنقل في سجل طويل دون فهرس أو وسوم |
| يعطي القادمين الجدد والقائمين على الصيانة مستقبلًا «لماذا» | قد يصبح بيروقراطيًا إن تطلب كل خيار صغير سجلًا |
| يجعل القرارات قابلة للمراجعة عبر طلبات السحب العادية | يسجّل المنطق، لا الفرض؛ وقد ينجرف الكود عن القرار |

التوتر المحوري بين الالتقاط والكلفة. سجّل القليل جدًا فتفقد المنطق؛ وسجّل الكثير جدًا فلا يقرأ أحد السجلات، أو يتوقف الفريق عن كتابتها. والنقطة المثلى هي القرارات المكلفة العكس أو المرجح التشكيك فيها. ولأن سجل القرار يصف النية فقط، اقرن المهم منها بـ[دالة اللياقة المعمارية](../دالة-اللياقة-المعمارية/) التي تتحقق من أن الكود ما زال يحترمها.

## ملاحظات التنفيذ

- **اكتبه حين تقرر.** السياق في أطزج حالاته لحظة القرار. وما زالت السجلات بأثر رجعي للقرارات الموروثة المهمة جديرة بالكتابة، لكن علّمها كذلك.
- **أبقِ العواقب صادقة.** العواقب السلبية أثمن جزء. فالسجل الذي يسرد الفوائد فقط يُقرأ كتسويق ولن يُوثق به.
- **راجع سجلات القرارات طلباتِ سحب.** حالة Proposed أثناء فتح طلب السحب، وAccepted عند الدمج. وهذا يعيد استخدام سير عمل يعرفه الجميع أصلًا.
- **اربط في الاتجاهين.** تشير السجلات المستبدلة إلى الأمام؛ وتشير السجلات الجديدة إلى الخلف. واربط سجلات القرارات من الكود الذي تؤثر فيه حين يفيد ذلك، مثلًا في ملف README لوحدة.
- **لا تحرر التاريخ.** إصلاح خطأ مطبعي مقبول؛ وتغيير ما تقرر ليس مقبولًا. وهذا ما وُجد الاستبدال من أجله.
- **حدّد نطاق السجل.** سجل واحد لكل مستودع أو لكل نظام هو المعتاد. ويمكن أن تعيش القرارات على مستوى المؤسسة في سجل مركزي تشير إليه سجلات الفرق.
- **تجنب القرارات المتعفنة.** قاعدة الكود المليئة ببقايا غير مشروحة هي [تدفق الحمم](../تدفق-الحمم/)؛ وتسهّل سجلات القرارات معرفة ما هو مقصود وما يمكن إزالته.

## استخدامات معروفة

- قدّم Michael Nygard الصيغة في Cognitect عام 2011، وانتشرت على نطاق واسع من هناك.
- وضع Thoughtworks Technology Radar «lightweight architecture decision records» في حلقة Adopt (التبنّي).
- يوصي Azure Well-Architected Framework من Microsoft بالاحتفاظ بسجل قرارات معمارية.
- كتبت هندسة Spotify علنًا عن متى تكتب فرقها سجلات القرارات المعمارية.
- تشمل الأدوات المفتوحة `adr-tools` لـNat Pryce وقالب MADR الذي يصونه مجتمع adr.github.io.

## أنماط ذات صلة

- [عملية طلب التعليقات](../عملية-طلب-التعليقات/): النقاش قبل القرار؛ وسجل القرار هو السجل الموجز بعده.
- [دالة اللياقة المعمارية](../دالة-اللياقة-المعمارية/): تحوّل قرارًا مسجلًا إلى فحص مؤتمت.
- [المعماري يُنفّذ أيضًا](../المعماري-يُنفّذ-أيضًا/): المعماريون الذين يبنون يميلون إلى كتابة سجلات قرارات أكثر رسوخًا.
- [مراجعة الشيفرة](../مراجعة-الشيفرة/): الآلية المعتادة لاقتراح سجلات القرارات وقبولها.
- [قانون كونواي](../قانون-كونواي/): كثير من القرارات المهمة تتعلق بحدود تعكس بنية الفريق، وتستحق سجلًا.
- [تدفق الحمم](../تدفق-الحمم/): النمط المضاد للكود المتبقي غير المشروح الذي يساعد سجل القرارات على منعه.
- [شلل التحليل](../شلل-التحليل/): نمط الفشل حين لا يستطيع الفريق الالتزام بأي قرار؛ ويساعد سجل قرار قصير بعواقب صريحة الفرق على الالتزام والمضي.

## المراجع وقراءات إضافية

- Michael Nygard، «Documenting Architecture Decisions»، مدونة Cognitect، 2011. الوصف الأصلي. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- موقع مجتمع Architectural Decision Records، بما فيه قالب MADR. <https://adr.github.io/>
- Martin Fowler، «Architecture Decision Record»، martinfowler.com. <https://martinfowler.com/bliki/ArchitectureDecisionRecord.html>
- Microsoft، «Maintain an architecture decision record (ADR)»، Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record>
- Thoughtworks Technology Radar، «Lightweight Architecture Decision Records». <https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records>
- Spotify Engineering، «When Should I Write an Architecture Decision Record»، 2020. <https://engineering.atspotify.com/2020/04/when-should-i-write-an-architecture-decision-record>
- Andrew Harmel-Law، «Scaling the Practice of Architecture, Conversationally»، martinfowler.com، 2021. يستخدم سجلات القرارات المعمارية ضمن عملية استشارة. <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Nat Pryce، adr-tools. <https://github.com/npryce/adr-tools>
- Michael Keeling، *Design It! From Programmer to Software Architect*، Pragmatic Bookshelf، 2017. <https://pragprog.com/titles/mkdsa/design-it/>
- Wikipedia، «Architectural decision». <https://en.wikipedia.org/wiki/Architectural_decision>
