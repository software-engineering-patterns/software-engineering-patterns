---
title: النشر المستمر
slug: النشر-المستمر
category: devops
kind: pattern
summary: يذهب كل تغيير يجتاز الخط الآلي إلى الإنتاج آليًا، دون خطوة إصدار بشرية، محروسًا بالمراقبة والتراجع الآلي.
aliases:
  - النشر المستمر
  - النشر المستمر
  - Continuous Deployment
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - التسليم-المستمر
  - خط-أنابيب-النشر
  - إصدار-الكناري
  - مفتاح-الميزة
  - التطوير-القائم-على-الجذع
  - اختبار-الدخان
  - هدف-مستوى-الخدمة
  - النشر-المتدحرج
---
# النشر المستمر

## ملخص

يأخذ النشر المستمر [التسليم المستمر](../التسليم-المستمر/) خطوة أبعد: لا قرار إصدار يدويًا. كل إيداع يجتاز [خط أنابيب النشر](../خط-أنابيب-النشر/) الآلي يُنشر إلى الإنتاج من تلقاء نفسه، عادةً خلال دقائق إلى ساعة من دمجه. وتحل مراقبة الإنتاج، والطرح التدريجي، والتراجع الآلي محل البوابة البشرية.

## الغرض

تقصير الوقت من تغيير مدموج إلى تغذية راجعة حقيقية من المستخدمين إلى الحد الأدنى الذي تسمح به الأتمتة، وإبقاء كل تغيير إنتاجي صغيرًا قدر الإمكان، وإزالة طابور العمل المنتهي غير المُصدر، بالثقة في التحقق الآلي بدلًا من الموافقة البشرية.

## المشكلة

تخيّل فريقًا يشغّل تطبيق توصيل طعام ويمارس أصلًا التسليم المستمر. كل بناء أخضر قابل للإصدار، والإصدار يستغرق نقرة واحدة. ومع ذلك عمليًا يُضغط الزر مرتين في الأسبوع، على يد المناوب أيًّا كان، بعد نظرة سريعة على قائمة التغييرات. وبين الضغطات، يتكدس 30 إلى 60 تغييرًا.

تضيف البوابة البشرية قليلًا من الأمان. لا يستطيع الشخص الذي يضغط الزر مراجعة 40 تغييرًا مراجعة ذات معنى، فتصبح الموافقة طقسًا. لكنها تضيف تأخيرًا وحجم دفعة: حين يسبب إصدار الثلاثاء قفزة في عمليات الدفع الفاشلة، يضطر الفريق لتنصيف 40 تغييرًا من ثمانية أشخاص، انتقل بعضهم إلى عمل آخر وفقد السياق. وينتظر إصلاح من سطر واحد لخطأ مطبعي في صفحة المطعم ثلاثة أيام للوصول إلى المستخدمين بلا سبب سوى أن الإصدار التالي يوم الخميس.

وصف Timothy Fitz هذه الديناميكية في IMVU عام 2009: حالما تصبح اختباراتك الآلية ومراقبة الإنتاج جيدة بما يكفي لئلا يضيف الإنسان شيئًا عند البوابة، يكون الأثر الرئيسي للبوابة جعل كل إصدار أكبر وأبطأ.

## السياق والقوى المؤثرة

- **يقود حجم الدفعة المخاطر.** تغيير واحد لكل نشر يجعل السبب والنتيجة واضحين؛ وأربعون لا تفعل.
- **الموافقة البشرية على الدفعات الكبيرة سطحية.** لا يستطيع الناس مراجعة ما لم يكتبوه مراجعة ذات معنى، فكثيرًا ما تعطي البوابة شعورًا بالأمان لا الأمان.
- **لا تلتقط الاختبارات الآلية كل شيء أبدًا.** لا تظهر بعض الإخفاقات إلا تحت حركة حقيقية، وبيانات حقيقية، ونطاق حقيقي.
- **يستطيع الإنتاج التحقق.** تستطيع المقاييس، والسجلات، و[المراقبة الاصطناعية](../المراقبة-الاصطناعية/) اكتشاف التراجعات بسرعة إن قست الأشياء الصحيحة.
- **تحتاج بعض التغييرات إنسانًا على أي حال**، مثل الميزات التي يجب أن يعلنها التسويق، أو المراجعة القانونية، أو التواصل مع العملاء.
- **تتفاوت كلفة النشر السيئ.** زر مكسور في صفحة ويب يختلف عن دفتر أستاذ تالف أو جهاز طبي غير آمن.
- **يجب أن يكون التراجع رخيصًا** حتى يكون النشر الآلي آمنًا.

## الحل

أزل خطوة الإصدار اليدوية واستثمر الجهد الذي كانت تأخذه في ضمانات آلية تجري قبل كل نشر وبعده.

- **انشر كل إيداع أخضر.** حين ينجح الخط، يبدأ النشر آليًا. لا أحد يضغط زرًا.
- **أبقِ التغييرات صغيرة.** يعني [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/) والتكامل المتكرر أن كل نشر يحتوي إيداعًا واحدًا أو بضعة.
- **افصل النشر عن الإصدار.** يُشحن الكود غير الجاهز للمستخدمين معتمًا خلف [مفتاح الميزة](../مفتاح-الميزة/). النشر مستمر؛ ويبقى إصدار الميزات خيارًا منفصلًا متعمدًا، كثيرًا ما يتخذه فريق المنتج.
- **اطرح تدريجيًا.** انشر إلى شريحة صغيرة أولًا، بوصفه [إصدار الكناري](../إصدار-الكناري/)، ووسّع فقط إن بقيت الصحة جيدة. و[النشر المتدحرج](../النشر-المتدحرج/) هو الحد الأدنى.
- **تحقق آليًا بعد النشر.** شغّل [اختبارات الدخان](../اختبار-الدخان/) مقابل الإصدار الجديد وقارن معدلات الأخطاء والكمون بالإصدار السابق، مستخدمًا أهدافًا مثل [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/).
- **تراجع آليًا** حين يفشل التحقق، وأوقف النشرات الأخرى حتى ينظر إنسان.
- **وفّر مكبحًا.** يدع مفتاح تجميد النشر الناس يوقفون التدفق مؤقتًا أثناء حادث أو حدث عمل حساس.

المشاركون:

- **خط النشر**: ينتج أثرًا متحققًا منه لكل إيداع.
- **متحكم النشر**: يلتقط الآثار الخضراء، وينشرها تدريجيًا، ويقرر الترقية أو التراجع.
- **إشارات الصحة**: معدل الأخطاء، والكمون، والتشبع، ومقاييس العمل مثل الطلبات المكتملة.
- **آلية التراجع**: تعود إلى الأثر السابق بسرعة، ما يتطلب تغييرات بيانات متوافقة عكسيًا.
- **مفتاح التجميد**: إيقاف يتحكم فيه المشغّل للأتمتة.
- **مفاتيح الميزات**: تتحكم فيما يراه المستخدمون، باستقلال عما هو منشور.

## البنية

```mermaid
flowchart LR
    Merge[Merge to mainline] --> Pipeline[Deployment pipeline]
    Pipeline -->|fail| Stop[Stop the line]
    Pipeline -->|pass| Freeze{Deploy freeze on?}
    Freeze -->|yes| Hold[Hold until lifted]
    Freeze -->|no| Canary[Deploy to canary slice]
    Canary --> Verify{Healthy compared with baseline?}
    Verify -->|yes| Full[Roll out to all instances]
    Verify -->|no| Rollback[Automatic rollback and alert]
```

الفرق الوحيد عن بنية التسليم المستمر أن معيّن «يقرر العمل» قد زال، واستُبدل بفحوص آلية بعد النشر. يتدفق التغيير المدموج مباشرة عبر الخط إلى شريحة كناري. ويقارن متحكم النشر صحة الكناري بخط الأساس ويرقّي التغيير إلى كل نسخة أو يتراجع عنه ويستدعي إنسانًا. ويستطيع مفتاح التجميد إمساك التدفق، لكن الافتراضي هو الشحن.

## مثال

يجري متحكم النشر هذا بـTypeScript بعد أن ينشر الخط أثرًا أخضر. ينشر إلى شريحة كناري، ويراقب الصحة لنافذة ثابتة، ويقارنها بالإصدار المستقر، ثم يرقّي أو يتراجع. وتجلس استدعاءات البنية التحتية خلف واجهات صغيرة، فيسهل اختبار منطق القرار.

```typescript
// deploy-controller/controller.ts
interface Artifact {
  version: string;
  imageDigest: string;
  commitSha: string;
}

interface HealthSnapshot {
  requests: number;
  errorRate: number;     // 0..1
  p99LatencyMs: number;
  checkoutSuccessRate: number; // business signal, 0..1
}

interface Platform {
  deployCanary(artifact: Artifact, trafficPercent: number): Promise<void>;
  promote(artifact: Artifact): Promise<void>;
  rollbackCanary(): Promise<void>;
  health(slice: "canary" | "stable", windowSeconds: number): Promise<HealthSnapshot>;
}

interface Controls {
  isDeployFrozen(): Promise<boolean>;
  notify(message: string): Promise<void>;
}

interface Policy {
  canaryTrafficPercent: number;
  observationSeconds: number;
  checkIntervalSeconds: number;
  minRequests: number;
  maxErrorRateIncrease: number;     // absolute, for example 0.005
  maxLatencyRatio: number;          // canary p99 / stable p99
  maxCheckoutSuccessDrop: number;   // absolute, for example 0.01
}

export type Verdict = { healthy: true } | { healthy: false; reason: string };

export function judge(canary: HealthSnapshot, stable: HealthSnapshot, policy: Policy): Verdict {
  if (canary.requests < policy.minRequests) return { healthy: true }; // not enough data yet to judge
  if (canary.errorRate - stable.errorRate > policy.maxErrorRateIncrease) {
    return { healthy: false, reason: `error rate ${canary.errorRate.toFixed(4)} vs ${stable.errorRate.toFixed(4)}` };
  }
  if (canary.p99LatencyMs > stable.p99LatencyMs * policy.maxLatencyRatio) {
    return { healthy: false, reason: `p99 ${canary.p99LatencyMs} ms vs ${stable.p99LatencyMs} ms` };
  }
  if (stable.checkoutSuccessRate - canary.checkoutSuccessRate > policy.maxCheckoutSuccessDrop) {
    return { healthy: false, reason: "checkout success rate dropped" };
  }
  return { healthy: true };
}

const sleep = (seconds: number) => new Promise((r) => setTimeout(r, seconds * 1000));

export async function deployContinuously(
  artifact: Artifact,
  platform: Platform,
  controls: Controls,
  policy: Policy,
): Promise<"deployed" | "rolled-back" | "held"> {
  if (await controls.isDeployFrozen()) {
    await controls.notify(`Deploy of ${artifact.version} held: freeze is on.`);
    return "held";
  }

  await platform.deployCanary(artifact, policy.canaryTrafficPercent);
  const checks = Math.ceil(policy.observationSeconds / policy.checkIntervalSeconds);

  for (let i = 0; i < checks; i++) {
    await sleep(policy.checkIntervalSeconds);
    const [canary, stable] = await Promise.all([
      platform.health("canary", policy.checkIntervalSeconds),
      platform.health("stable", policy.checkIntervalSeconds),
    ]);
    const verdict = judge(canary, stable, policy);
    if (!verdict.healthy) {
      await platform.rollbackCanary();
      await controls.notify(
        `Rolled back ${artifact.version} (${artifact.commitSha.slice(0, 8)}): ${verdict.reason}. Deploys paused for review.`,
      );
      return "rolled-back";
    }
  }

  await platform.promote(artifact);
  await controls.notify(`Deployed ${artifact.version} to all instances.`);
  return "deployed";
}
```

تستدعيه المرحلة الأخيرة من الخط بسياسة محافظة. والمتحكم كود عادي، فتستطيع اختبار `judge` وحدويًا بلقطات مصطنعة وتشغيل التدفق كله مقابل `Platform` مزيفة.

```typescript
// deploy-controller/main.ts
import { deployContinuously } from "./controller.js";
import { kubernetesPlatform, slackAndFlagControls } from "./adapters.js";

const artifact = {
  version: process.env.BUILD_VERSION!,
  imageDigest: process.env.IMAGE_DIGEST!,
  commitSha: process.env.GIT_SHA!,
};

const outcome = await deployContinuously(artifact, kubernetesPlatform("orders-api"), slackAndFlagControls(), {
  canaryTrafficPercent: 5,
  observationSeconds: 600,
  checkIntervalSeconds: 60,
  minRequests: 500,
  maxErrorRateIncrease: 0.005,
  maxLatencyRatio: 1.25,
  maxCheckoutSuccessDrop: 0.01,
});

process.exitCode = outcome === "rolled-back" ? 1 : 0;
```

إشارة العمل مهمة. تعيد تراجعات كثيرة `200 OK` ومع ذلك تكسر المنتج، فكثيرًا ما يكون انخفاض عمليات الدفع المكتملة أبكر إنذار صادق.

## متى تستخدمه

- خدمات الويب والواجهات البرمجية الخلفية التي تشغّلها بنفسك، حيث نشر إصدار جديد تحت سيطرتك ويستغرق دقائق.
- الفرق ذات خط موثوق سريع ومراقبة إنتاج جيدة، التي تجد أن خطوة الإصدار اليدوية أصبحت ختمًا مطاطيًا.
- المنتجات حيث التغذية الراجعة السريعة من مستخدمين حقيقيين أهم من تنسيق الإصدارات مع أحداث خارجية.
- حين يكون التراجع رخيصًا وآمنًا، لأن تغييرات قاعدة البيانات متوافقة عكسيًا والآثار محفوظة.
- حين تريد أصغر تغيير ممكن لكل نشر حتى يسهل نسب الحوادث.

## متى لا تستخدمه

- البرنامج الذي يثبّته المستخدمون ويحدّثونه بأنفسهم (تطبيقات الهاتف عبر متاجر التطبيقات، وتطبيقات سطح المكتب، والبرامج الثابتة المدمجة). تستطيع النشر باستمرار للمختبرين الداخليين، لكن الإصدار العام له إيقاعه الخاص.
- الأنظمة حيث يستطيع تغيير سيئ واحد التسبب في ضرر لا رجعة فيه، مثل الأجهزة الطبية، أو التحكم في الطيران، أو بعض أنظمة التسوية المالية، ما لم تسمح اللوائح وحجة السلامة لديك صراحة بالإصدار الآلي.
- حين تكون مجموعة الاختبارات أو المراقبة ضعيفة. دون تحقق آلي قوي، تزيل إزالة البوابة البشرية الأمان الوحيد الذي كان لديك. مارس التسليم المستمر أولًا.
- العقود أو اللوائح التي تتطلب موافقة بشرية موثّقة لكل تغيير إنتاجي. يلائم التسليم المستمر بخطوة موافقة آلية قابلة للتدقيق أفضل.
- حين تكون النشرات معطِّلة (توقف، وجلسات مفقودة، وعواصف تسخين الذاكرة المؤقتة). أصلح آلية النشر قبل النشر أكثر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أصغر دفعات ممكنة، فتشير الحوادث إلى تغيير واحد | يتطلب اختبارات آلية ومراقبة إنتاج قوية جدًا |
| لا طابور من العمل المنتهي غير المُصدر | تصل العلل التي تفلت إلى مستخدمين حقيقيين دون نظرة بشرية |
| يرى المطورون تغييرهم في الإنتاج بينما السياق طازج | يجب أن يكون كل تغيير متوافقًا عكسيًا مع البيانات ومع الإصدار السابق |
| يزيل مراسم الإصدار ومهمة الإصدار في المناوبة | تحتاج إطلاقات الميزات مفاتيح لتبقى منسقة مع العمل |
| يجبر على الاستثمار في التراجع، وقابلية الرصد، والمرونة | أصعب في إرضاء بعض أنظمة التدقيق والموافقة على التغيير |

التوتر المحوري بين الثقة الآلية والحكم البشري. تبدو البوابة البشرية آمنة، لكنها عمليًا فحص ضعيف يجعل الدفعات أكبر. ويزيلها النشر المستمر وينقل الحكم أبكر (إلى الاختبارات، ومراجعة الكود، والمفاتيح) وأبعد (إلى المراقبة والتراجع الآلي). وهذه مقايضة جيدة فقط حين تكون تلك الفحوص الآلية أفضل من نظرة الإنسان. وإن لم تكن، فستشحن العلل أسرع، فكن صادقًا بشأن جودة شبكة أمانك قبل إزالة البوابة.

## ملاحظات التنفيذ

- **اختر إشارات الصحة بعناية.** يلتقط معدل الأخطاء والكمون الانهيارات. وتلتقط مقاييس العمل (الطلبات، وتسجيلات الدخول، والمدفوعات) الإخفاقات الأدق. قارن مقابل الإصدار المستقر الجاري في الوقت نفسه، لا مقابل الأمس.
- **اشترط حركة كافية للحكم.** الكناري الذي خدم 20 طلبًا لا يثبت شيئًا. اضبط حدًا أدنى لعدد الطلبات وحدًا أدنى لوقت المراقبة.
- **توقف بعد تراجع آلي.** استمر في نشر إيداعات أخرى فوق تراجع فتفقد النسب النظيف الذي يجعل هذا النمط يعمل.
- **اجعل مفتاح التجميد سهل الإيجاد** وسجّل من استخدمه. العطلات، وأحداث المبيعات الكبرى، والحوادث النشطة أسباب نموذجية.
- **أبقِ تغييرات قاعدة البيانات متوافقة.** استخدم التوسيع والتقليص، حتى لا يواجه تراجع التطبيق أبدًا مخططًا لا يستطيع قراءته.
- **أبقِ سجل التغييرات مقروءًا.** اربط كل نشر بإيداعه، وطلب سحبه، وكاتبه، حتى يرى أي أحد ما هو حي.
- **لا تزال مراجعة الكود مهمة**، وربما أكثر، لأنها الآن آخر نظرة بشرية قبل الإنتاج.

## استخدامات معروفة

- شغّلت IMVU، كما وصف Timothy Fitz عام 2009، مجموعة اختبارات على مستوى العنقود لكل إيداع ونشرت التغييرات الناجحة إلى الإنتاج مرات كثيرة يوميًا.
- وصفت Etsy علنًا النشر إلى الإنتاج عشرات المرات يوميًا بأداتها Deployinator في أوائل العقد الثاني من القرن.
- انتقلت طبقة الويب في Facebook إلى نموذج دفع شبه مستمر، موصوف في «Rapid release at massive scale» (2017).
- تنشر شركات برمجيات كخدمة كثيرة كل طلب سحب مدموج آليًا باستخدام أدوات مثل Argo CD، أو Spinnaker، أو GitHub Actions مع متحكمات تسليم تدريجي مثل Argo Rollouts أو Flagger.

## أنماط ذات صلة

- [التسليم المستمر](../التسليم-المستمر/): الشرط المسبق؛ يزيل النشر المستمر قرار الإصدار اليدوي فيه.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): يوفر التحقق الآلي الذي يجب أن يجتازه كل إيداع.
- [إصدار الكناري](../إصدار-الكناري/): الطرح التدريجي المعتاد خلف النشر الآلي.
- [النشر المتدحرج](../النشر-المتدحرج/): طريقة أبسط لاستبدال النسخ تدريجيًا.
- [مفتاح الميزة](../مفتاح-الميزة/): يفصل إصدار الميزات عن النشر المستمر.
- [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/): يبقي كل دفعة منشورة صغيرة.
- [اختبار الدخان](../اختبار-الدخان/): فحص سريع بعد النشر للمسارات الحرجة.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يعرّف عتبات الصحة التي تطلق التراجع.

## المراجع وقراءات إضافية

- Timothy Fitz، «Continuous Deployment»، 2009. <https://timothyfitz.com/2009/02/08/continuous-deployment/>
- Timothy Fitz، «Continuous Deployment at IMVU: Doing the impossible fifty times a day»، 2009. <https://timothyfitz.com/2009/02/10/continuous-deployment-at-imvu-doing-the-impossible-fifty-times-a-day/>
- Jez Humble، «Continuous Delivery vs Continuous Deployment»، continuousdelivery.com، 2010. <https://continuousdelivery.com/2010/08/continuous-delivery-vs-continuous-deployment/>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Eric Ries، *The Lean Startup*، Crown Business، 2011، الذي يناقش النشر المستمر في IMVU.
- Chuck Rossi، «Rapid release at massive scale»، Engineering at Meta، 2017. <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Betsy Beyer وNiall Richard Murphy وDavid K. Rensin وKent Kawahara وStephen Thorne (محررون)، *The Site Reliability Workbook*، O'Reilly، 2018، الفصل 16، «Canarying Releases». <https://sre.google/workbook/canarying-releases/>
- Nicole Forsgren وJez Humble وGene Kim، *Accelerate: The Science of Lean Software and DevOps*، IT Revolution، 2018. <https://itrevolution.com/product/accelerate/>
- ويكيبيديا، «Continuous deployment». <https://en.wikipedia.org/wiki/Continuous_deployment>
