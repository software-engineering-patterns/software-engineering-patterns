---
title: المصدر الداخلي
slug: المصدر-الداخلي
category: organizational
kind: pattern
summary: طبّق ممارسات التعاون في المصدر المفتوح داخل الشركة، حتى يستطيع أي مهندس إيجاد كود فريق آخر وقراءته والمساهمة فيه بينما يبقى ذلك الفريق مسؤولًا عنه.
aliases:
  - المصدر الداخلي
  - المصدر المفتوح الداخلي
  - المصدر المفتوح المؤسسي
  - Inner Source
  - InnerSource
  - Internal open source
tags:
  - collaboration
  - open-source
  - code-ownership
  - developer-experience
related:
  - الملكية-الجماعية-للشيفرة
  - مراجعة-الشيفرة
  - فريق-المنصة
  - مجتمع-الممارسة
  - قانون-كونواي
  - لم-يُخترع-هنا
  - إعادة-اختراع-العجلة
  - التوثيق-كشيفرة
---
# المصدر الداخلي

## ملخص

يجلب المصدر الداخلي عادات عمل مشاريع [المصدر المفتوح](https://en.wikipedia.org/wiki/Open-source_software_development) إلى داخل جدران المؤسسة. فالمستودعات مرئية لكل مهندس، والفريق الذي يحتاج تغييرًا في مكوّن فريق آخر يستطيع اقتراحه طلبَ سحب بدلًا من تقديم طلب والانتظار، ويراجع الفريق المالك المساهمات ويدمجها وفق قواعد منشورة. وتبقى الملكية واضحة؛ ولا يُفتح إلا القدرة على المساهمة.

## أسماء أخرى

InnerSource (التهجئة التي يستخدمها مجتمع InnerSource Commons)؛ والمصدر المفتوح الداخلي (internal open source)؛ والمصدر المفتوح المؤسسي (corporate open source).

## الغرض

إزالة عنق الزجاجة «لا يستطيع تغيير هذا الكود إلا الفريق المالك» دون التخلي عن المساءلة، حتى تتحسن المكونات المشتركة بسرعة احتياجات مستخدميها ويتوقف تكاثر التنفيذات المكررة عبر الشركة.

## المشكلة

لدى بائع تجزئة مكتبة مشتركة لحساب الضرائب يملكها فريق المنصة المالية. ويحتاجها فريق الدفع لدعم قاعدة ضريبية جديدة لبائعي السوق. فيقدّمون طلبًا. ويوافق فريق المنصة المالية على أنه منطقي ويضعه في قائمة مهامه خلف طلبات ست فرق أخرى؛ والتقدير ربعان.

لدى فريق الدفع موعد إطلاق. فينسخون المكتبة إلى مستودعهم، ويضيفون القاعدة، ويشحنون. وبعد عام توجد أربع نسخ متفرعة من مكتبة الضرائب عبر الشركة، لكلٍّ إصلاحات أخطاء مختلفة، واثنتان منها تحسبان حالة تقريب حدية بشكل مختلف. ويجد تدقيق أن الطلب نفسه قد يُفرض عليه ضريبة مختلفة حسب القناة التي وضعته. لم يختر أحد هذه النتيجة. إنها النتيجة المتوقعة لمكوّن تعتمد عليه فرق كثيرة ولا يُسمح إلا لفريق واحد بتغييره.

والسياسة المعاكسة تفشل أيضًا. فالشركة التي تتيح لأي شخص الدفع إلى أي مستودع تحصل على تغييرات سريعة ولا مساءلة: إصلاح سريع من فريق يكسر ثوابت فريق آخر، ولا يراجعه أحد بسياق حقيقي، ويتوقف المالكون الأصليون عن الشعور بالمسؤولية عن كود لم يعودوا يتحكمون فيه.

## السياق والقوى المؤثرة

- **للمكونات المشتركة مستخدمون أكثر من المالكين.** الطلب على التغييرات يتجاوز دائمًا سعة الفريق المالك.
- **الانتظار يولّد التفرعات.** حين يكون المسار الرسمي بطيئًا، تنسخ الفرق وتعدّل، وتتباعد النسخ. وهذه [إعادة اختراع العجلة](../إعادة-اختراع-العجلة/) بحكم الضرورة، يعززها كثيرًا [لم يُخترع هنا](../لم-يُخترع-هنا/).
- **الملكية يجب أن تبقى واضحة.** يجب أن يُسأل أحد عن جودة المكوّن، ومناوبته، وخارطة طريقه.
- **المساهمون يفتقرون إلى السياق.** الضيف من فريق آخر لا يعرف تاريخ المكوّن، أو ثوابته، أو اصطلاحاته.
- **المساهمات تكلف المضيف.** مراجعة كود شخص آخر وتوجيهه وصيانته تأخذ وقتًا لم تتضمنه خطة الفريق المضيف.
- **البنية التنظيمية تشكّل الكود.** بحسب [قانون كونواي](../قانون-كونواي/)، المكونات التي لا يغيرها إلا فريق واحد تميل إلى التشكل حول أولويات ذلك الفريق.

## الحل

تبنَّ الممارسات التي تتيح لمشاريع المصدر المفتوح قبول المساهمات من الغرباء مع الحفاظ على تصميم متماسك:

- **مفتوح افتراضيًا.** الكود المصدري، والمسائل، ووثائق التصميم، وخرائط الطريق مرئية لكل المهندسين. والاكتشاف نصف المعركة: لا يستطيع الناس المساهمة فيما لا يستطيعون إيجاده.
- **مسار مساهمة موثق.** لكل مستودع مصدر داخلي ملف README يشرح ما يفعله المكوّن وملف CONTRIBUTING يشرح كيفية البناء، والاختبار، واقتراح التغييرات، والحصول على مراجعة. وملفات «التوثيق الأساسي» هذه نمط من أنماط InnerSource Commons بحد ذاتها.
- **المودِعون الموثوقون.** أعضاء مسمّون من الفريق المضيف (أو مساهمون مثبتون من مكان آخر) يراجعون مساهمات الضيوف ويدمجونها، ويوجّهون المساهمين، ويحمون تصميم المكوّن. ويسمي InnerSource Commons هذا الدور المودِع الموثوق (trusted committer).
- **تواصل مكتوب غير متزامن.** تحدث النقاشات في المسائل وطلبات السحب حيث يستطيع المساهمون مستقبلًا قراءتها، لا في أحاديث الممرات.
- **توقعات مستوى الخدمة.** يلتزم المضيف بالرد على المساهمات في غضون وقت معلن، ويلتزم المساهمون بدعم ما يساهمون به لفترة بعد الدمج (نمط «ضمان الثلاثين يومًا»).
- **التقدير.** تُحتسب المساهمات في كود الفرق الأخرى في تقييمات الأداء ويُحتفى بها، وإلا لن ينفق أحد وقتًا عليها.

المشاركون:

- **الفريق المضيف**: يملك المكوّن، وخارطة طريقه، وتشغيله. ويقرر ما يقبله.
- **المساهم الضيف**: مهندس من فريق آخر يحتاج تغييرًا ويعرض إجراءه.
- **المودِع الموثوق**: يراجع، ويوجّه، ويدمج؛ ويعمل جسرًا بين المضيف والضيوف.
- **مالك منتج المكوّن**: يرتب أولوية عمل الفريق المضيف نفسه ويقرر هل تلائم الميزات المقترحة اتجاه المكوّن.
- **الأدوات المشتركة**: منصة استضافة كود على مستوى الشركة مع البحث، وطلبات السحب، والتكامل المستمر، وقواعد ملكية الكود.

يختلف المصدر الداخلي عن [الملكية الجماعية للشيفرة](../الملكية-الجماعية-للشيفرة/). ففي الملكية الجماعية، يجوز لكل عضو في فريق واحد تغيير أي جزء من كود ذلك الفريق في أي وقت. وفي المصدر الداخلي، تبقى الملكية لفريق واحد؛ وتساهم الفرق الأخرى عبر مسار موثق مُراجع. ويختلف أيضًا عن مجرد وضع كل شيء في مستودع أحادي: [المستودع الأحادي](../المستودع-الأحادي/) يجعل الكود في المتناول ماديًا، بينما يتعلق المصدر الداخلي بالقواعد الاجتماعية والإجرائية التي تجعل المساهمات مرحبًا بها وآمنة.

## البنية

```mermaid
sequenceDiagram
    participant G as Guest contributor (checkout team)
    participant R as Repository (README, CONTRIBUTING)
    participant TC as Trusted committer (finance platform)
    participant CI as Continuous integration
    G->>R: Find component, read contribution guide
    G->>TC: Open issue describing the need
    TC-->>G: Agree on approach, point to the right seams
    G->>R: Open pull request with change and tests
    R->>CI: Build and test
    CI-->>TC: Checks pass
    TC->>G: Review comments
    G->>R: Revise
    TC->>R: Merge and release
    Note over G,TC: Guest supports the change for 30 days after merge
```

يجد الضيف المكوّن عبر البحث المشترك، ويقرأ دليل المساهمة، ويفتح مسألة قبل كتابة الكثير من الكود، حتى يُتفق على المقاربة قبل إنفاق الجهد. ويشير المودِع الموثوق إلى نقاط التوسيع الصحيحة، ويراجع طلب السحب حالما تنجح الفحوص المؤتمتة، ويدمجه. ثم يملك الفريق المضيف التغيير، مع بقاء الضيف مسؤولًا عن الأخطاء خلال فترة ضمان.

## مثال

المصدر الداخلي ثقافة في معظمه، لكن قليلًا من الأتمتة يبقي وعوده مرئية. تعمل مهمة TypeScript هذه ليلًا على مؤسسة GitHub. ولكل مستودع موسوم بموضوع `inner-source`، تتحقق من وجود التوثيق الأساسي وتقيس كم تنتظر طلبات السحب من الضيوف (من أشخاص خارج الفريق المضيف) أول رد. وتستخدم واجهة GitHub REST البرمجية مع `fetch`.

```typescript
const API = "https://api.github.com";

interface Repo { name: string; topics: string[]; archived: boolean }
interface PullRequest {
  number: number;
  created_at: string;
  user: { login: string };
  html_url: string;
}
interface Review { submitted_at: string; user: { login: string } }
interface IssueComment { created_at: string; user: { login: string } }

interface HealthReport {
  repo: string;
  missingDocs: string[];
  guestPrs: number;
  medianFirstResponseHours: number | null;
  overdue: string[]; // PR URLs waiting longer than the response promise
}

class GitHub {
  constructor(private readonly token: string, private readonly org: string) {}

  private async get<T>(path: string): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      headers: {
        authorization: `Bearer ${this.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
      },
    });
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
    return (await res.json()) as T;
  }

  private async exists(path: string): Promise<boolean> {
    const res = await fetch(`${API}${path}`, {
      method: "HEAD",
      headers: { authorization: `Bearer ${this.token}` },
    });
    return res.ok;
  }

  repos = () => this.get<Repo[]>(`/orgs/${this.org}/repos?per_page=100`);
  teamMembers = (team: string) =>
    this.get<{ login: string }[]>(`/orgs/${this.org}/teams/${team}/members?per_page=100`);
  pulls = (repo: string) =>
    this.get<PullRequest[]>(`/repos/${this.org}/${repo}/pulls?state=all&per_page=50`);
  reviews = (repo: string, n: number) => this.get<Review[]>(`/repos/${this.org}/${repo}/pulls/${n}/reviews`);
  comments = (repo: string, n: number) =>
    this.get<IssueComment[]>(`/repos/${this.org}/${repo}/issues/${n}/comments`);
  hasFile = (repo: string, path: string) => this.exists(`/repos/${this.org}/${repo}/contents/${path}`);
}

const REQUIRED_DOCS = ["README.md", "CONTRIBUTING.md", ".github/CODEOWNERS"];
const HOUR_MS = 3_600_000;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export async function innerSourceHealth(
  gh: GitHub,
  hostTeams: Record<string, string>, // repo name -> host team slug
  responsePromiseHours: number,
  now = new Date(),
): Promise<HealthReport[]> {
  const repos = (await gh.repos()).filter((r) => !r.archived && r.topics.includes("inner-source"));

  return Promise.all(
    repos.map(async (repo): Promise<HealthReport> => {
      const docChecks = await Promise.all(REQUIRED_DOCS.map((p) => gh.hasFile(repo.name, p)));
      const missingDocs = REQUIRED_DOCS.filter((_, i) => !docChecks[i]);

      const team = hostTeams[repo.name];
      const hosts = new Set(team ? (await gh.teamMembers(team)).map((m) => m.login) : []);
      const guestPrs = (await gh.pulls(repo.name)).filter((pr) => !hosts.has(pr.user.login));

      const waits: number[] = [];
      const overdue: string[] = [];
      for (const pr of guestPrs) {
        const [reviews, comments] = await Promise.all([gh.reviews(repo.name, pr.number), gh.comments(repo.name, pr.number)]);
        const hostResponses = [
          ...reviews.map((r) => ({ at: r.submitted_at, who: r.user.login })),
          ...comments.map((c) => ({ at: c.created_at, who: c.user.login })),
        ]
          .filter((r) => hosts.has(r.who))
          .map((r) => new Date(r.at).getTime());
        const opened = new Date(pr.created_at).getTime();
        const first = hostResponses.length > 0 ? Math.min(...hostResponses) : null;
        const waitedHours = ((first ?? now.getTime()) - opened) / HOUR_MS;
        if (first !== null) waits.push(waitedHours);
        else if (waitedHours > responsePromiseHours) overdue.push(pr.html_url);
      }

      const med = median(waits);
      return {
        repo: repo.name,
        missingDocs,
        guestPrs: guestPrs.length,
        medianFirstResponseHours: med === null ? null : Math.round(med * 10) / 10,
        overdue,
      };
    }),
  );
}
```

ينشر مكتب برنامج المصدر الداخلي، أو الفرق المضيفة نفسها، النتائج حيث يستطيع الجميع رؤيتها:

```typescript
const gh = new GitHub(process.env.GITHUB_TOKEN ?? "", "acme-retail");

const reports = await innerSourceHealth(
  gh,
  { "tax-engine": "finance-platform", "address-validation": "customer-data" },
  48, // host teams promise a first response within two days
);

for (const r of reports) {
  const docs = r.missingDocs.length ? `missing ${r.missingDocs.join(", ")}` : "docs ok";
  console.log(
    `${r.repo}: ${docs}; ${r.guestPrs} guest PRs; median first response ${r.medianFirstResponseHours ?? "n/a"} h; ${r.overdue.length} overdue`,
  );
  r.overdue.forEach((url) => console.log(`  waiting: ${url}`));
}
// tax-engine: docs ok; 7 guest PRs; median first response 9.5 h; 1 overdue
//   waiting: https://github.com/acme-retail/tax-engine/pull/212
// address-validation: missing CONTRIBUTING.md; 2 guest PRs; median first response 61 h; 0 overdue
```

الأرقام ليست بطاقة نتائج لمعاقبة الفرق. بل تجعل وعد المضيف («نرد في غضون يومين») قابلًا للفحص، وتُظهر أين يحتاج فريق مساعدة: فريق التحقق من العناوين يتلقى مساهمات دون دليل مساهمة ويرد ببطء، وهو ما يشير إلى أنه يحتاج وقتًا أكثر للمودِعين الموثوقين أو أولويات متنافسة أقل.

## متى تستخدمه

- تعتمد عدة فرق على مكوّن مشترك، ولا يستطيع الفريق المالك مواكبة طلباتها.
- ترى تفرعات، أو نسخًا، أو إعادات تنفيذ متوازية للقدرة نفسها عبر الفرق.
- المهندسون معطلون ينتظرون فرقًا أخرى من أجل تغييرات صغيرة مفهومة جيدًا.
- تستخدم المؤسسة أصلًا منصة استضافة كود مشتركة ومراجعة قائمة على طلبات السحب.
- تريد نشر المعرفة عبر حدود الفرق وتسهيل تنقل المهندسين بين الفرق.

## متى لا تستخدمه

- الكود خاضع لسرية صارمة أو فصل تنظيمي (بعض أنظمة الأمان، أو التداول، أو البيانات الشخصية). فقد يكون الانفتاح داخل الشركة بحد ذاته مشكلة امتثال.
- لا يملك الفريق المضيف أي سعة للمراجعة والتوجيه. ففتح المساهمات دون وقت للمودِعين الموثوقين ينتج طابورًا من طلبات السحب المتجاهلة، وهو أسوأ من «لا» واضحة.
- المكوّن يتغير بسرعة كبيرة، أو تصميمه غير مستقر لدرجة أن المساهمات الخارجية ستتعارض في الغالب مع العمل الجاري.
- لا تكافئ المؤسسة إلا المخرج على خارطة طريق كل فريق. فدون تقدير للمساهمات العابرة للفرق، لن يقدمها الناس.
- «المكوّن المشترك» في الحقيقة تفصيل داخلي لفريق واحد بلا مستخدمين آخرين. أبقه بسيطًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل أعناق زجاجة الفريق المالك للتغييرات المفهومة جيدًا | مراجعة الضيوف وتوجيههم تكلف الفريق المضيف وقتًا حقيقيًا |
| يقلل التفرعات والتنفيذات المكررة | قد لا يطابق كود الضيف تصميم المضيف ويجب إعادة العمل عليه |
| ينشر المعرفة ويبني علاقات عابرة للفرق | يتطلب تغييرًا ثقافيًا، وتقديرًا، ودعمًا إداريًا |
| تبقى الملكية والمساءلة واضحتين | تحتاج قابلية الاكتشاف والتوثيق استثمارًا مستدامًا |
| توثّق النقاشات المكتوبة العلنية القرارات للقرّاء اللاحقين | الردود البطيئة من المضيف تثبط المساهمين بسرعة |

التوتر المحوري بين الانفتاح والرعاية. كلما ساهم الآخرون بحرية أكبر، تطور المكوّن أسرع لمستخدميه، وصعب على مالكيه إبقاؤه متماسكًا وقابلًا للدعم. ويحل المصدر الداخلي هذا كما تفعل مشاريع المصدر المفتوح السليمة: المساهمة مفتوحة، والدمج ليس كذلك. استثمر في المودِعين الموثوقين، وأدلة المساهمة، والفحوص المؤتمتة حتى يكون قول نعم رخيصًا، واجعل وعد الرد من الفريق المضيف صريحًا حتى يعرف الضيوف ما يتوقعونه.

## ملاحظات التنفيذ

- **ابدأ بمكوّن أو اثنين عليهما طلب كبير.** المشاريع التجريبية ذات الألم الحقيقي تجعل الفائدة مرئية.
- **اكتب التوثيق الأساسي أولًا.** README، وCONTRIBUTING، ومدونة سلوك، وقواعد ملكية الكود تخفض كلفة كل مساهمة لاحقة. وعاملها [توثيقًا كشيفرة](../التوثيق-كشيفرة/).
- **احمِ وقت المودِعين الموثوقين.** أعطِ المودِعين الموثوقين حصة معترفًا بها من وقتهم للمراجعة والتوجيه، وبدّل الدور.
- **اتفقوا على المسائل أولًا.** اطلب من الضيوف فتح مسألة قبل طلب سحب كبير، حتى تظهر تعارضات التصميم قبل كتابة الكود.
- **استخدم الفحوص المؤتمتة.** التدقيق، والاختبارات، وقواعد [مراجعة الشيفرة](../مراجعة-الشيفرة/) التي يفرضها التكامل المستمر تتيح للمراجعين التركيز على التصميم.
- **اجعله مرئيًا ومكافأً.** احتسب المساهمات العابرة للفرق في تقييمات الأداء واحتفِ بها علنًا.
- **اربط الناس.** يساعد [مجتمع ممارسة](../مجتمع-الممارسة/) للمصدر الداخلي الفرق المضيفة على تبادل ما ينجح.
- **اقرنه بمنصة.** [فريق المنصة](../فريق-المنصة/) الذي يملك مكونات واسعة الاستخدام مضيف طبيعي، ويمنعه المصدر الداخلي من أن يصبح طابور تذاكر.

## استخدامات معروفة

- صاغ Tim O'Reilly المصطلح عام 2000 لوصف استخدام ممارسات المصدر المفتوح داخل الشركات.
- تبني PayPal، الذي وصفه Andy Oram في *Getting Started with InnerSource*، من أفضل الأمثلة المؤسسية توثيقًا.
- يجمع *Adopting InnerSource* لـDanese Cooper وKlaas-Jan Stol دراسات حالة من عدة شركات كبيرة.
- تصون مؤسسة InnerSource Commons مكتبة أنماط علنية يكتبها المجتمع، بما فيها Trusted Committer، و30-Day Warranty، وBase Documentation.

## أنماط ذات صلة

- [الملكية الجماعية للشيفرة](../الملكية-الجماعية-للشيفرة/): يجوز لكل عضو في فريق واحد تغيير أي جزء من كوده؛ ويفتح المصدر الداخلي مسارًا مُراجعًا للفرق الأخرى بينما تبقى الملكية في مكانها.
- [مراجعة الشيفرة](../مراجعة-الشيفرة/): الآلية التي تُقبل عبرها مساهمات الضيوف.
- [فريق المنصة](../فريق-المنصة/): يملك المكونات المشتركة وكثيرًا ما يعمل الفريق المضيف.
- [مجتمع الممارسة](../مجتمع-الممارسة/): ينشر عادات المصدر الداخلي عبر الفرق.
- [قانون كونواي](../قانون-كونواي/): يفسر لماذا تشكّل الملكية المقيدة بفريق الكود المشترك، ولماذا يغيّر فتح المساهمات ذلك الشكل.
- [لم يُخترع هنا](../لم-يُخترع-هنا/): الموقف الذي يقاومه المصدر الداخلي بجعل كود الفرق الأخرى سهل إعادة الاستخدام والتحسين.
- [إعادة اختراع العجلة](../إعادة-اختراع-العجلة/): التكرار الذي يهدف المصدر الداخلي إلى منعه.
- [التوثيق كشيفرة](../التوثيق-كشيفرة/): يبقي أدلة المساهمة مُدارة الإصدارات ومُراجعة بجانب الكود.

## المراجع وقراءات إضافية

- Danese Cooper وKlaas-Jan Stol، *Adopting InnerSource: Principles and Case Studies*، O'Reilly Media، 2018. <https://innersourcecommons.org/learn/books/adopting-innersource-principles-and-case-studies/>
- Andy Oram، *Getting Started with InnerSource*، O'Reilly Media، 2015. <https://innersourcecommons.org/learn/books/getting-started-with-innersource/>
- InnerSource Commons، «InnerSource Patterns». <https://patterns.innersourcecommons.org/>
- InnerSource Commons، نمط «Trusted Committer». <https://patterns.innersourcecommons.org/p/trusted-committer>
- InnerSource Commons، نمط «30 Day Warranty». <https://patterns.innersourcecommons.org/p/30-day-warranty>
- Karl Fogel، *Producing Open Source Software*، O'Reilly Media، 2005. ممارسات المصدر المفتوح التي يستعيرها المصدر الداخلي.
- GitHub Docs، «Setting guidelines for repository contributors». <https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors>
- Wikipedia، «Inner source». <https://en.wikipedia.org/wiki/Inner_source>
