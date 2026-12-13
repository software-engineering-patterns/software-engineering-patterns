---
title: GitOps
slug: gitops
category: devops
kind: pattern
summary: احتفظ بالحالة المرغوبة التصريحية لنظام في Git ودع وكلاء برمجيين يسحبونها باستمرار ويوفقون النظام الجاري ليطابقها.
aliases:
  - GitOps
  - العمليات عبر طلب السحب
  - GitOps
  - Operations by Pull Request
tags:
  - devops
  - deployment
  - kubernetes
  - automation
related:
  - البنية-التحتية-كشيفرة
  - السياسة-كشيفرة
  - البنية-التحتية-غير-القابلة-للتغيير
  - ابنِ-مرة-انشر-مرات
  - خط-أنابيب-النشر
  - النشر-المستمر
  - مسار-التدقيق
  - التطوير-القائم-على-الجذع
---
# GitOps

## ملخص

GitOps نموذج تشغيل يحمل فيه مستودع Git الحالة المرغوبة الكاملة التصريحية لنظام، ويسحب وكلاء يعملون داخل البيئة المستهدفة تلك الحالة باستمرار ويوفقون النظام الحي نحوها. تغيّر الإنتاج بدمج إيداع، وتتراجع بعكس واحد. ويُكتشف أي فرق بين Git والواقع، ويُصحّح افتراضيًا.

## أسماء أخرى

العمليات عبر طلب السحب (Operations by Pull Request)، العبارة التي استخدمتها Weaveworks حين قدّمت المصطلح عام 2017. وتصف الأدوات أحيانًا الآلية بأنها «النشر القائم على السحب» أو «التوفيق المستمر».

## الغرض

جعل Git المصدر الوحيد للحقيقة حول ما ينبغي أن يجري، وجعل كل تغيير قابلًا للمراجعة والعكس، وإبقاء النظام الجاري متقاربًا مع تلك الحقيقة آليًا، دون منح خطوط النشر صلاحية كتابة مباشرة على الإنتاج.

## المشكلة

يشغّل فريق منصة دزينة عناقيد [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes). تنشر فرق التطبيقات عبر خط CI يشغّل `kubectl apply` في نهاية كل بناء. فيحمل الخط إذن بيانات اعتماد المسؤول لكل عنقود، مخزنة في نظام CI. وقلّص مهندس يصحح حادثًا نشرًا يدويًا ونسي إعادة توسيعه. وعدّل آخر ConfigMap مباشرة لاختبار إصلاح. وشغّل ثالث خطًا من فرع ميزة «فقط للتجربة» على التجهيز.

بعد أسبوع، لا أحد يستطيع القول بثقة ما يجري في الإنتاج أو لماذا. تُظهر سجلات الخط ما طُبّق، لا ما تغير منذ ذلك الحين. وتُظهر مقارنة البيانات في المستودع بالعنقود عشرات الفروق، بعضها مقصود وبعضها عرضي. وحين يجب إعادة بناء عنقود بعد ترقية فاشلة، يدرك الفريق أن المستودع ليس وصفًا موثوقًا له.

هناك مشكلتان متشابكتان. مصدر الحقيقة ملتبس، لأن المستودع، وتاريخ الخط، والعنقود كلها تختلف. والنشر قائم على الدفع، فلا شيء يلاحظ حين ينجرف النظام بعد الدفع.

## السياق والقوى المؤثرة

- **تدعو المنصات التصريحية إلى سير عمل تصريحي.** يوفق المنسّقون مثل Kubernetes أصلًا الموارد نحو مواصفة معلنة؛ والإعلانات تحتاج فقط موطنًا ذا سلطة.
- **يوفر Git أصلًا المراجعة، والتاريخ، والتأليف.** طلبات السحب، والإيداعات الموقعة، وحماية الفروع أدوات ناضجة للتحكم بالتغيير.
- **بيانات الاعتماد في CI سطح هجوم كبير.** الخط الذي يستطيع الدفع إلى كل عنقود خطٌّ يستطيع، إن اختُرق، تدمير كل عنقود.
- **الانجراف يحدث.** يغيّر البشر والأدوات الأخرى الأنظمة الحية؛ ولا يلاحظ دفع لمرة واحدة أبدًا.
- **يجب أن يكون التراجع سريعًا وواضحًا.** في الحادث، يحتاج الناس طريقة واحدة مفهومة جيدًا للعودة.
- **ليس كل شيء ينتمي إلى Git.** تحتاج الأسرار، والقيم المولّدة، وبيانات وقت التشغيل معالجة منفصلة.

## الحل

صف الحالة المرغوبة كلها تصريحيًا وخزّنها في Git. وشغّل وكيلًا (يُسمّى كثيرًا مشغّلًا أو متحكمًا) داخل كل بيئة مستهدفة أو بجانبها. يسحب الوكيل الحالة المرغوبة من Git، ويرصد الحالة الفعلية، ويحسب الفرق، ويطبّق التغييرات حتى تطابق الفعلية المرغوبة. ويكرر هذا مع كل إيداع جديد ووفق مؤقت، فتُعكس التغييرات اليدوية أو يُبلّغ عنها على الأقل.

يكثّف مشروع OpenGitOps، تحت Cloud Native Computing Foundation، هذا في أربعة مبادئ: الحالة المرغوبة **تصريحية**؛ وهي **ذات إصدارات وثابتة**، بتاريخ كامل؛ و**تُسحب آليًا** بوكلاء برمجيين؛ و**تُوفّق باستمرار**، مع وكلاء يرصدون الحالة الفعلية ويطبّقون الحالة المرغوبة.

ينكمش دور خط CI. فهو يبني الآثار ويختبرها، ثم يقترح تغييرًا على مستودع الإعدادات، عادةً بتحديث بصمة صورة. ودمج ذلك التغيير هو النشر. ولا يلمس الخط العنقود أبدًا.

المشاركون:

- **مستودع الإعدادات**: مستودع Git يحمل البيانات، أو قيم Helm، أو طبقات Kustomize، أو إعلانات أخرى، عادةً مجلد واحد لكل بيئة.
- **وكيل التوفيق**: يعمل في البيئة، ويسحب الحالة المرغوبة، ويقارن، ويطبّق، ويبلّغ عن الحالة. Argo CD وFlux مثالان شائعان.
- **النظام المستهدف**: العنقود أو المنصة التي تكشف الحالة الحالية وتقبل تحديثات تصريحية.
- **خط CI**: يبني الآثار وينشرها ويفتح طلبات سحب لتحديث مستودع الإعدادات.
- **المراجعون والسياسات**: بشر وفحوص آلية، مثل [السياسة كشيفرة](../السياسة-كشيفرة/)، توافق على التغييرات قبل الدمج.

## البنية

```mermaid
flowchart LR
    Dev[Engineer] -->|pull request| Config[(Config repo in Git)]
    CI[CI pipeline] -->|PR: bump image digest| Config
    CI --> Registry[(Artifact registry)]
    subgraph Cluster[Target environment]
        Agent[Reconciliation agent] -->|apply diff| Live[Running resources]
        Live -->|actual state| Agent
    end
    Agent -->|pull desired state| Config
    Live -->|pull images| Registry
    Agent -->|sync status| Config
```

لاحظ اتجاه الأسهم الداخلة إلى العنقود: لا شيء من الخارج يدفع إلى الداخل. يسحب الوكيل من Git ويسحب وقت التشغيل الصور من السجل. ولا يكتب CI إلا إلى Git والسجل. وذلك القلب هو الحجة الأمنية لـGitOps: تعيش بيانات اعتماد تغيير الإنتاج داخل الإنتاج، يحملها وكيل تعليمته الوحيدة «طابق هذا الإيداع».

## مثال

كود TypeScript التالي وكيل توفيق صغير عمدًا، لإظهار الآلية التي تنفذها أدوات مثل Argo CD وFlux بعمق أكبر بكثير. يجري على فترات، ويحدد أحدث إيداع على فرع البيئة، ويقارن الموارد المرغوبة والحية ببصمة المحتوى، ويطبّق الفروق، ويقلّم الموارد التي أُزيلت من Git، ويبلّغ عن الانجراف.

```typescript
import { createHash } from "node:crypto";

export interface Resource {
  kind: string;
  name: string;
  spec: Record<string, unknown>;
}

export interface DesiredStateSource {
  headCommit(branch: string): Promise<string>;
  resourcesAt(commit: string, path: string): Promise<Resource[]>;
}

export interface Cluster {
  list(managedBy: string): Promise<Resource[]>;
  apply(resource: Resource, managedBy: string): Promise<void>;
  remove(resource: Resource): Promise<void>;
}

export interface SyncReport {
  commit: string;
  applied: string[];
  pruned: string[];
  driftCorrected: string[];
  inSync: boolean;
}

const keyOf = (r: Resource) => `${r.kind}/${r.name}`;

// Stable hash: sort keys so field order in YAML does not count as drift.
function digest(spec: unknown): string {
  const canonical = JSON.stringify(spec, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
  return createHash("sha256").update(canonical).digest("hex");
}

export class Reconciler {
  private lastSyncedCommit?: string;

  constructor(
    private readonly source: DesiredStateSource,
    private readonly cluster: Cluster,
    private readonly opts: { branch: string; path: string; appName: string; prune: boolean },
  ) {}

  async reconcile(): Promise<SyncReport> {
    const commit = await this.source.headCommit(this.opts.branch);
    const desired = new Map((await this.source.resourcesAt(commit, this.opts.path)).map((r) => [keyOf(r), r]));
    const live = new Map((await this.cluster.list(this.opts.appName)).map((r) => [keyOf(r), r]));

    const applied: string[] = [];
    const driftCorrected: string[] = [];
    for (const [key, want] of desired) {
      const have = live.get(key);
      if (have && digest(have.spec) === digest(want.spec)) continue;
      await this.cluster.apply(want, this.opts.appName);
      // A difference with no new commit means someone changed the live system.
      (have && commit === this.lastSyncedCommit ? driftCorrected : applied).push(key);
    }

    const pruned: string[] = [];
    if (this.opts.prune) {
      for (const [key, have] of live) {
        if (!desired.has(key)) {
          await this.cluster.remove(have);
          pruned.push(key);
        }
      }
    }

    this.lastSyncedCommit = commit;
    return { commit, applied, pruned, driftCorrected, inSync: true };
  }
}
```

يعمل الوكيل داخل العنقود ببيانات اعتماد محصورة في مساحة أسمائه الخاصة. ولا يراها CI أبدًا.

```typescript
const reconciler = new Reconciler(gitSource, inClusterApi, {
  branch: "main",
  path: "environments/production/checkout",
  appName: "checkout",
  prune: true,
});

async function loop(): Promise<never> {
  for (;;) {
    try {
      const report = await reconciler.reconcile();
      if (report.driftCorrected.length > 0) {
        await alert(`checkout: reverted manual changes to ${report.driftCorrected.join(", ")}`);
      }
      console.info(JSON.stringify({ event: "gitops.sync", ...report }));
    } catch (error) {
      console.error(JSON.stringify({ event: "gitops.sync_failed", error: String(error) }));
    }
    await new Promise((resolve) => setTimeout(resolve, 60_000));
  }
}

void loop();

declare const gitSource: DesiredStateSource;
declare const inClusterApi: Cluster;
declare function alert(message: string): Promise<void>;
```

يبدو الإصدار الآن هكذا: يبني CI `checkout` ويدفع الصورة، ثم يفتح طلب سحب يغيّر `environments/staging/checkout/deployment.yaml` إلى بصمة الصورة الجديدة. وبعد المراجعة والدمج، يطبّقه وكيل التجهيز خلال دقيقة. والترقية إلى الإنتاج طلب سحب ثانٍ ينسخ البصمة نفسها إلى مجلد الإنتاج. والتراجع `git revert`.

## متى تستخدمه

- تقبل منصتك إعدادات تصريحية وتبلّغ عن الحالة الحالية، كما يفعل Kubernetes ومعظم مستويات التحكم السحابية.
- تريد سجلًا واحدًا قابلًا للمراجعة والعكس لما يجري في كل بيئة.
- تدير عناقيد أو بيئات كثيرة وتحتاجها أن تتقارب دون خطوط لكل هدف.
- تريد إزالة بيانات اعتماد الإنتاج من أنظمة CI.
- سبّب الانجراف من التغييرات اليدوية حوادث وتريد اكتشافه وتصحيحه آليًا.

## متى لا تستخدمه

- حين يكون النظام المستهدف أمريًا فقط، بلا طريقة لقراءة الحالة الحالية أو التطبيق تصريحيًا؛ ستنتهي بكتابة طبقة ترجمة هشة.
- للتغييرات التي يجب حسابها وقت التشغيل أو التي تتغير باستمرار (أعداد النسخ المتماثلة للموسّع الآلي، وكلمات المرور المولّدة). استثنِ تلك الحقول من التوفيق أو أدرها في مكان آخر.
- لترحيلات مخطط قاعدة البيانات وغيرها من العمليات المرتبة أحادية الاتجاه. تفترض حلقات التوفيق تغييرات متقاربة عديمة التكرار؛ وتحتاج الترحيلات أداة متسلسلة، كثيرًا مع [التوسيع والتقليص](../التوسيع-والتقليص/).
- حين لا يستطيع فريقك بعد إبقاء Git سليمًا: الفروع طويلة العمر، والدمج غير المراجع، والأسرار في التاريخ تقوّض النموذج كله.
- لخدمة صغيرة واحدة على مضيف واحد، حيث يكلّف الوكيل وتخطيط المستودع أكثر مما يوفران.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تاريخ Git سجل كامل منسوب لكل تغيير | الحالة المرغوبة في Git جيدة بقدر عملية المراجعة حولها فقط |
| التراجع `git revert` | تحتاج الأسرار آليات إضافية (أسرار مختومة أو خارجية) |
| يُكتشف الانجراف ويُصحّح باستمرار | قد يحارب التصحيح الآلي التغييرات الطارئة المشروعة |
| لم يعد CI يحتاج بيانات اعتماد الإنتاج | تتعقد بنية المستودع عبر بيئات كثيرة |
| تدير الآلية نفسها أي عدد من العناقيد | التغذية الراجعة غير متزامنة؛ «مدموج» ليس نفس «سليم» |

التوتر المحوري بين التحكم والفورية. يصر GitOps على أن يمر كل تغيير عبر Git، وهذا يعطيك المراجعة، والتاريخ، والتقارب، لكنه يبطئ المهندس الذي يريد تغيير قيمة واحدة الآن أثناء حادث. وتعالجه معظم الفرق بالسماح بمسار كسر زجاج موثّق: أوقف التوفيق مؤقتًا لتطبيق واحد، وأجرِ التغيير الطارئ، ثم أودعه في Git واستأنف. وإن أصبح مسار كسر الزجاج روتينيًا، تعود إلى مصدر حقيقة ملتبس.

## ملاحظات التنفيذ

- **افصل كود التطبيق عن الإعدادات.** يبقي مستودع إعدادات مخصص، أو مجلد مفصول بوضوح، تاريخ النشر مقروءًا ويدعك تمنح صلاحيات مختلفة.
- **ثبّت بالبصمة.** أشر إلى صور الحاويات ببصمة ثابتة، لا بوسم قابل للتغيير مثل `latest`، حتى يحدد الإيداع بالكامل ما يجري. ويقترن هذا طبيعيًا بـ[ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/).
- **رقِّ بطلب سحب.** نمذج البيئات مجلدات أو طبقات ورقِّ بنسخ إصدار من واحدة إلى التالية. وتجنب الفروع طويلة العمر لكل بيئة، التي تتباعد؛ وينطبق [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/) على الإعدادات أيضًا.
- **عالج الأسرار منفصلة.** خزّن أسرارًا مشفرة في Git أو أشر إلى مخزن خارجي؛ انظر [إدارة الأسرار](../إدارة-الأسرار/).
- **أبلغ عن السلامة، لا عن المزامنة فقط.** قد يطابق مورد Git ويظل في حلقة انهيار. يبلّغ الوكلاء الجيدون عن حالة المزامنة والسلامة معًا.
- **تجاهل الحقول التي يملكها آخرون.** تكتب الموسّعات الآلية، وخطافات القبول، والمتحكمات حقولًا أيضًا؛ اضبط الوكيل ليتجاهلها، وإلا سيتذبذب.
- **تحقق قبل الدمج.** شغّل التحقق من المخطط، وفحوص السياسات، وفرقًا معروضًا في طلبات السحب، لأن الدمج هو النشر.
- **اعرف أين يقع GitOps.** [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/) الفكرة الأوسع لتعريف البنية التحتية في الكود؛ وGitOps نموذج تشغيل واحد لها، يعرّفه Git مصدرًا للحقيقة والتوفيق المستمر القائم على السحب. والخط الذي يشغّل `terraform apply` عند الدمج بنية تحتية كود بسير عمل Git، لكنه دون توفيق مستمر لا يفي بمبادئ OpenGitOps.

## استخدامات معروفة

- يوفق Argo CD، وهو مشروع متخرج في CNCF، تطبيقات Kubernetes من Git ويعرض حالة المزامنة والسلامة.
- يوفر Flux، وهو أيضًا مشروع متخرج في CNCF، متحكمات GitOps لـKubernetes ونشأ في Weaveworks.
- صاغت Weaveworks المصطلح عام 2017، واصفةً كيف شغّلت خدمتها الخاصة القائمة على Kubernetes.
- تتبع متحكمات Kubernetes نفسها حلقة الرصد، والمقارنة، والفعل نفسها على مستوى الموارد المفردة.

## أنماط ذات صلة

- [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/): الأساس؛ يضيف GitOps Git سلطةً والتوفيق المستمر القائم على السحب.
- [السياسة كشيفرة](../السياسة-كشيفرة/): فحوص آلية على طلبات السحب وضوابط قبول تبقي التغييرات السيئة خارج Git وخارج العنقود.
- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): يعلن GitOps أي أثر ثابت ينبغي أن يجري؛ وتستبدل المنصة، لا تحرر.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): تنقل الترقية بطلب سحب بصمة أثر واحد عبر البيئات.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): في GitOps ينتهي الخط عند إيداع بدلًا من أمر نشر.
- [النشر المستمر](../النشر-المستمر/): GitOps طريقة واحدة لأتمتة الخطوة الأخيرة.
- [مسار التدقيق](../مسار-التدقيق/): يوفر تاريخ Git واحدًا للتغييرات التشغيلية.

## المراجع وقراءات إضافية

- OpenGitOps، «GitOps Principles v1.0.0»، Cloud Native Computing Foundation. <https://opengitops.dev/>
- Alexis Richardson، «GitOps: Operations by Pull Request»، مدونة Weaveworks، 2017. المنشور الذي قدّم المصطلح.
- Billy Yuen وAlexander Matyushentsev وTodd Ekenstam وJesse Suen، *GitOps and Kubernetes: Continuous Deployment with Argo CD, Jenkins X, and Flux*، Manning، 2021. <https://www.manning.com/books/gitops-and-kubernetes>
- توثيق Argo CD. <https://argo-cd.readthedocs.io/en/stable/>
- توثيق Flux. <https://fluxcd.io/>
- توثيق Kubernetes، «Controllers». <https://kubernetes.io/docs/concepts/architecture/controller/>
- Kief Morris، *Infrastructure as Code: Dynamic Systems for the Cloud Age*، الطبعة الثانية، O'Reilly Media، 2020.
- ويكيبيديا، «GitOps». <https://en.wikipedia.org/wiki/GitOps>
