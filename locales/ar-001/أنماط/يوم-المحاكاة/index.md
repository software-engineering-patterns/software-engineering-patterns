---
title: يوم المحاكاة
slug: يوم-المحاكاة
category: devops
kind: pattern
summary: جدول تمرينًا مُعدًّا يتسبب فيه فريق عمدًا في إخفاق أو يحاكيه، ثم يراقب كيف يستجيب النظام والناس، ليجد نقاط الضعف قبل أن تجدها حادثة حقيقية.
aliases:
  - يوم المحاكاة
  - اختبار التعافي من الكوارث
  - تمرين الإخفاق
  - Game Day
  - Disaster Recovery Testing
  - DiRT
  - Failure Drill
tags:
  - resilience
  - incident-management
  - site-reliability-engineering
  - testing
related:
  - هندسة-الفوضى
  - قيادة-الحوادث
  - المراجعة-اللاحقة-دون-لوم
  - دليل-التشغيل
  - تجاوز-الفشل
  - هدف-مستوى-الخدمة
  - المراقبة-الاصطناعية
  - قاطع-الدائرة
---
# يوم المحاكاة

## ملخص

يوم المحاكاة تمرين مخطط ومحدود بوقت يحقن فيه فريق إخفاقًا واقعيًا في نظام (أو يمر عليه على الورق) ويتمرن على اكتشافه، والاستجابة له، والتعافي منه. وهو يختبر التقنية، والمراقبة، وأدلة التشغيل، والناس في الوقت نفسه. ومثل [تمرين الحريق](https://en.wikipedia.org/wiki/Fire_drill)، تأتي قيمته من التمرن تحت ظروف مضبوطة على ما كان سيُتعلم لولا ذلك أثناء طوارئ حقيقية.

## أسماء أخرى

اختبار التعافي من الكوارث (Disaster Recovery Testing أو DiRT، وهو اسم برنامج Google على مستوى الشركة)، وتمرين الإخفاق (failure drill)، وتمرين المرونة (resilience exercise). وتسمى النسخة الورقية فقط عادةً تمرين الطاولة (tabletop exercise).

## الغرض

بناء ثقة مبررة في أن النظام وفريقه يستطيعان معالجة إخفاقات محددة، بإثارة تلك الإخفاقات عمدًا في وقت تختاره، مع أشخاص مستعدين للمراقبة، والتدخل، والتعلم.

## المشكلة

تعمل خدمة المخزون لديك في منطقتي توفر مع [تجاوز فشل](../تجاوز-الفشل/) آلي لقاعدة بياناتها. يقول مخطط المعمارية ذلك، ووافقت عليه مراجعة التصميم، ولم يحدث تجاوز الفشل فعلًا في الإنتاج قط. وفي إحدى الليالي تفقد منطقة الكهرباء. وتُرقّى النسخة المتماثلة، لكن مجمّع اتصالات التطبيق يظل يحاول عنوان الرئيسية القديمة عشرين دقيقة بسبب مدخل DNS مخزن مؤقتًا. والإنذار الذي كان ينبغي أن ينطلق كان موجهًا إلى فريق تغير اسمه في الربع الماضي. ويجد المهندس المناوب دليل تشغيل تجاوز الفشل، الذي يشير إلى لوحة لم تعد موجودة.

كل واحدة من نقاط الضعف تلك كانت قابلة للاكتشاف. ولا تظهر أي منها في اختبارات الوحدة، أو اختبارات التكامل، أو مراجعات التصميم، لأنها تعيش في الفواصل بين المكونات، والإعدادات، والناس. والطريقة الموثوقة الوحيدة لمعرفة هل يعمل التعافي هي جعله يحدث. والسؤال هل تجعله يحدث في الثانية ظهرًا يوم أربعاء والفريق كله يشاهد، أم تنتظر حدوثه في الثانية فجرًا يوم عطلة.

## السياق والقوى المؤثرة

- **مسارات التعافي تتعفن.** الكود والإعدادات التي لا تعمل إلا أثناء الإخفاقات تحصل على أقل تمرين وتنجرف أسرع.
- **الناس يحتاجون التمرن.** المستجيبون الذين لم يروا تجاوز فشل قط سيكونون بطيئين وقلقين أثناء تجاوز حقيقي.
- **المراقبة غير مثبتة حتى تنطلق.** قد يكون الإنذار الذي لم ينطلق قط مضبوطًا خطأً، أو موجهًا خطأً، أو صامتًا.
- **حقن الإخفاق خطر.** قد يسبب يوم المحاكاة الانقطاع نفسه الذي يُقصد منعه، فيحتاج ضمانات وطريقة للإيقاف.
- **الوقت والانتباه نادران.** إجراء التمارين يكلف ساعات هندسية كان يمكن أن تذهب إلى الميزات.
- **الإنتاج يختلف عن بيئة التجهيز.** تأتي أثمن النتائج من البيئات الحقيقية، وهو ما يرفع المخاطر.

## الحل

عامل الإخفاق شيئًا يُتمرن عليه. يختار الفريق سيناريو، ويكتب ما يتوقع حدوثه، ويحقن الإخفاق بطريقة مضبوطة، ويراقب ما يحدث فعلًا، ويدوّن الفروق. وقد جلب Jesse Robbins، الذي أدار مثل هذه التمارين في Amazon بلقب «Master of Disaster»، مصطلح «game day» من خلفيته في مكافحة الحرائق؛ ووسّع برنامج DiRT في Google الفكرة إلى الشركة كلها.

ليوم المحاكاة هؤلاء المشاركون:

- **مدير اللعبة (أو الميسّر)**: يصمم السيناريو، ويتحكم في الحقن، ويستطيع إلغاء التمرين. يعرف ما الذي يُكسر؛ وقد لا يعرفه المستجيبون.
- **المستجيبون**: المهندسون المناوبون ومالكو الخدمات الذين يكتشفون الإخفاق ويعالجونه كما سيفعلون حقيقةً، مستخدمين أدوار [قيادة الحوادث](../قيادة-الحوادث/) إن استدعى السيناريو ذلك.
- **المراقبون**: يدوّنون ما يحدث، وأين يتردد الناس، وأي اللوحات يفتحونها، وأي توثيق يخذلهم.
- **أصحاب المصلحة**: الدعم، والفرق التي تواجه العملاء، والفرق المعتمدة، الذين يُخبرون مسبقًا، حتى يميزوا التمرين من الانقطاع الحقيقي.

وهذه الخطوات:

1. **اختر سيناريو** متجذرًا في مخاطرة حقيقية: فقدان منطقة، أو انتهاء مهلة اعتمادية، أو انتهاء صلاحية شهادة، أو غياب مهندس رئيسي، أو استعادة قاعدة بيانات.
2. **صُغ فرضية** بلغة السلوك المرئي للمستخدم: «إن فشلت منطقة واحدة، تبقى نسبة نجاح الدفع فوق 99% وتتجاوز قاعدة البيانات الفشل في غضون 60 ثانية».
3. **عرّف نطاق الانفجار وشروط الإلغاء.** حدّ النطاق (منطقة واحدة، أو نسبة من حركة المرور، أو مستأجر غير حرج) واتفقوا على حدود صارمة توقف التمرين فورًا.
4. **أعلنه** وتأكد من جاهزية التراجع.
5. **احقن وراقب.** راقب زمن الاكتشاف، والاستجابة، والتعافي، والأثر على المستخدم مقابل الفرضية.
6. **استعد واستخلص.** أعد النظام إلى حالته الطبيعية، ثم أجرِ مراجعة على طريقة [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/) لما فاجأك، وسجّل الإجراءات.

## البنية

```mermaid
sequenceDiagram
    participant GM as Game master
    participant Sys as Production system
    participant Mon as Monitoring
    participant R as Responders
    GM->>Mon: Confirm steady state
    GM->>Sys: Inject failure (limited blast radius)
    Sys-->>Mon: Metrics change
    Mon-->>R: Alert fires (or not)
    R->>Sys: Diagnose and mitigate using runbooks
    GM->>Mon: Check abort conditions continuously
    alt Abort condition hit
        GM->>Sys: Roll back injection immediately
    end
    GM->>Sys: End injection
    GM->>R: Debrief and record findings
```

يملك مدير اللعبة التجربة وشبكة الأمان؛ ويملك المستجيبون الاستجابة. وتقع المراقبة بينهما بوصفها شيئًا تحت الاختبار بقدر ما هو النظام. وطوال الوقت، يراقب مدير اللعبة شروط الإلغاء ويستطيع إنهاء التمرين في أي لحظة. ويغلق الاستخلاص الحلقة: كل فجوة بين الفرضية والواقع تصبح بند إجراء.

## مثال

يوم المحاكاة في معظمه حدث بشري، لكن الحقن والحواجز الواقية ينتميان إلى الكود، حتى يكونا قابلين للتكرار وآمنين. ويأخذ مشغّل TypeScript هذا سيناريو بفرضية، وشروط إلغاء، وحقن بتراجع مطابق، ثم يسجّل كل ما يحدث للاستخلاص.

```typescript
interface MetricsClient {
  value(query: string): Promise<number>;
}

interface Injection {
  description: string;
  start(): Promise<void>;
  rollback(): Promise<void>;
}

interface Expectation {
  name: string;
  query: string;
  holds: (value: number) => boolean;
}

interface GameDayScenario {
  name: string;
  hypothesis: string;
  steadyState: Expectation[];
  abortIf: Expectation[];
  injection: Injection;
  durationMs: number;
  sampleEveryMs: number;
}

interface Observation {
  at: Date;
  name: string;
  value: number;
  ok: boolean;
}

export interface GameDayReport {
  scenario: string;
  hypothesis: string;
  outcome: "hypothesis-held" | "hypothesis-failed" | "aborted" | "not-started";
  observations: Observation[];
  notes: string[];
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function runGameDay(s: GameDayScenario, metrics: MetricsClient): Promise<GameDayReport> {
  const report: GameDayReport = {
    scenario: s.name,
    hypothesis: s.hypothesis,
    outcome: "not-started",
    observations: [],
    notes: [],
  };

  const sample = async (checks: Expectation[]): Promise<Observation[]> =>
    Promise.all(
      checks.map(async (c) => {
        const value = await metrics.value(c.query);
        return { at: new Date(), name: c.name, value, ok: c.holds(value) };
      }),
    );

  const baseline = await sample(s.steadyState);
  report.observations.push(...baseline);
  if (baseline.some((o) => !o.ok)) {
    report.notes.push("System was not in steady state; exercise not started.");
    return report;
  }

  report.notes.push(`Injecting: ${s.injection.description}`);
  await s.injection.start();
  let hypothesisHeld = true;

  try {
    const deadline = Date.now() + s.durationMs;
    while (Date.now() < deadline) {
      await sleep(s.sampleEveryMs);
      const guards = await sample(s.abortIf);
      const steady = await sample(s.steadyState);
      report.observations.push(...guards, ...steady);

      const tripped = guards.find((o) => !o.ok);
      if (tripped) {
        report.outcome = "aborted";
        report.notes.push(`Abort condition "${tripped.name}" hit with value ${tripped.value}.`);
        return report;
      }
      if (steady.some((o) => !o.ok)) hypothesisHeld = false;
    }
    report.outcome = hypothesisHeld ? "hypothesis-held" : "hypothesis-failed";
    return report;
  } finally {
    await s.injection.rollback();
    report.notes.push("Injection rolled back.");
  }
}

// Usage: block the primary database in one zone for checkout's canary tenant
declare const metrics: MetricsClient;
declare const networkPolicy: {
  denyEgress(service: string, target: string, zone: string): Promise<void>;
  restoreEgress(service: string, target: string, zone: string): Promise<void>;
};

const zoneDbOutage: GameDayScenario = {
  name: "Orders database primary unreachable from zone us-east-1a",
  hypothesis: "Checkout success stays above 99% and p99 latency below 800 ms while the database fails over.",
  steadyState: [
    { name: "checkout success rate", query: "checkout_success_ratio{tenant='canary'}[1m]", holds: (v) => v >= 0.99 },
    { name: "checkout p99 ms", query: "checkout_latency_p99_ms{tenant='canary'}[1m]", holds: (v) => v < 800 },
  ],
  abortIf: [
    { name: "global checkout success", query: "checkout_success_ratio[1m]", holds: (v) => v >= 0.97 },
    { name: "payment errors per minute", query: "payment_errors_total[1m]", holds: (v) => v < 50 },
  ],
  injection: {
    description: "Deny egress from checkout pods in us-east-1a to orders-db primary.",
    start: () => networkPolicy.denyEgress("checkout", "orders-db-primary", "us-east-1a"),
    rollback: () => networkPolicy.restoreEgress("checkout", "orders-db-primary", "us-east-1a"),
  },
  durationMs: 10 * 60_000,
  sampleEveryMs: 15_000,
};

const report = await runGameDay(zoneDbOutage, metrics);
console.log(report.outcome, report.notes);
```

يرفض المشغّل البدء إن كان النظام غير سليم أصلًا، ويفحص شروط الإلغاء مع كل عينة، ويتراجع دائمًا في كتلة `finally`، حتى إن رمت أخذ العينات استثناءً. وترمّز فحوص الحالة المستقرة الفرضية؛ وترمّز فحوص الإلغاء حدود الأمان، وهي أرخى وأوسع من الفرضية عمدًا. وما لا يستطيع الكود التقاطه يذهب إلى الاستخلاص: هل وصل الإنذار إلى الشخص الصحيح، وكم استغرقه ليفهمه، وهل كان [دليل التشغيل](../دليل-التشغيل/) صحيحًا.

## متى تستخدمه

- قبل الاعتماد على آلية تعافٍ لم تمرّنها قط، مثل تجاوز فشل المنطقة، أو استعادة النسخ الاحتياطية، أو الإخلاء الإقليمي.
- بعد تغييرات معمارية كبرى، أو ترحيلات، أو اعتماديات جديدة.
- لتدريب المهندسين المناوبين وقادة الحوادث الجدد في بيئة منخفضة المخاطر.
- للتحقق من أن الإنذارات، واللوحات، و[المراقبة الاصطناعية](../المراقبة-الاصطناعية/) تلتقط الإخفاقات التي تهمك.
- دوريًا للمسارات الحرجة، حتى لا تتعفن مسارات التعافي بصمت.
- حين تبدأ في اختبار المرونة ولست مستعدًا لتجارب مؤتمتة مستمرة.

## متى لا تستخدمه

- حين يكون للنظام نقاط ضعف معروفة غير مصلحة في المجال الذي ستختبره. أصلحها أولًا؛ فينبغي أن يختبر يوم المحاكاة معتقداتك، لا أن يؤكد فجوة معروفة على حساب عملائك.
- حين لا تملك طريقة موثوقة لإيقاف الحقن أو التراجع.
- حين تكون المراقبة أضعف من أن تخبرك هل يتأثر المستخدمون؛ فستكسر الأشياء معصوب العينين.
- أثناء فترات ذروة الأعمال، أو التجميد، أو بينما حادثة حقيقية جارية.
- بديلًا عن [هندسة الفوضى](../هندسة-الفوضى/) المستمرة على الأنظمة الناضجة حيث تعطي التجارب المؤتمتة تغطية أوسع وأكثر تكرارًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجد نقاط الضعف في مسارات التعافي، والمراقبة، والتوثيق قبل أن يجدها العملاء. | قد يسبب أثرًا حقيقيًا على العملاء إن فشلت الضمانات. |
| يدرّب الناس، لا الأنظمة فقط، تحت ضغط واقعي لكن مضبوط. | يكلف كتلة من الوقت المركّز من عدة مهندسين. |
| يبني ثقة مبررة في ادعاءات تجاوز الفشل والتعافي من الكوارث. | لا يغطي إلا السيناريوهات التي فكر أحدهم في تصميمها. |
| يُظهر المشكلات التنظيمية مثل الإنذارات الموجهة خطأً أو الملكية غير الواضحة. | قد تكون التمارين المعلنة أقل واقعية لأن الجميع متيقظ ومستعد. |
| النتائج ملموسة وسهلة ترتيب الأولوية. | تضيع النتائج إن لم تُتتبع الإجراءات مثل إجراءات المراجعات اللاحقة. |

التوتر المحوري بين الواقعية والأمان. كلما اقترب التمرين من إخفاق حقيقي (في الإنتاج، وغير معلن، وواسع النطاق)، علّم أكثر وخاطر أكثر. وينبغي أن تبدأ معظم الفرق في بيئة ما قبل الإنتاج أو بمرور على الطاولة، ثم تنتقل إلى الإنتاج بنطاق انفجار ضئيل وشروط إلغاء صارمة، وتوسع النطاق مع نمو الثقة. ويوم المحاكاة الذي لا يخاطر بشيء أبدًا عادةً لا يعلّم شيئًا؛ والذي يخاطر أكثر من اللازم يصبح هو الحادثة.

## ملاحظات التنفيذ

- **يوم المحاكاة مقابل هندسة الفوضى.** [هندسة الفوضى](../هندسة-الفوضى/) هي التخصص الأوسع للتجريب على النظام لبناء الثقة في سلوكه، كثيرًا بتجارب مستمرة مؤتمتة. ويوم المحاكاة حدث مجدول متمحور حول البشر قد يستخدم الأدوات نفسها لكنه يركز على التمرن على الاستجابة إلى جانب اختبار النظام. وتبدأ فرق كثيرة بأيام المحاكاة ثم تنمو إلى تجارب فوضى مستمرة.
- **يوم المحاكاة مقابل المراجعة اللاحقة.** تتعلم [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/) من إخفاق حدث لك؛ ويصنع يوم المحاكاة الإخفاق حتى تتعلم وفق جدولك. استخدم صيغة التدوين نفسها للاثنين.
- **ابدأ بتمارين الطاولة.** الحديث عن «قاعدة البيانات الرئيسية ذهبت، ماذا تفعل؟» لا يكلف شيئًا وكثيرًا ما يكشف أن أحدًا لا يعرف أين النسخ الاحتياطية.
- **اجعل شروط الإلغاء قابلة للقياس** وأوسع من الفرضية، وامنح مدير اللعبة سلطة منفردة للإيقاف.
- **بدّل الأدوار.** دع المهندسين المبتدئين يؤدون دور قائد الحادثة أثناء أيام المحاكاة؛ فهذا أأمن مكان للتعلم.
- **اختبر البعد البشري.** تزيل بعض التمارين شخصًا رئيسيًا («Pat على متن طائرة») لتجد جزر المعرفة المعزولة.
- **تتبّع النتائج.** كل مفاجأة تصبح إجراءً بمالك، تمامًا مثل إجراءات المراجعات اللاحقة.

## استخدامات معروفة

- أجرت Amazon أيام محاكاة في منتصف العقد الأول من القرن الحادي والعشرين بقيادة Jesse Robbins؛ وتصف AWS الآن أيام المحاكاة في إرشادات Well-Architected Framework.
- يجري برنامج Disaster Recovery Testing (DiRT) في Google تمارين على مستوى الشركة، وصفتها Kripa Krishnan في ACM Queue.
- نمت ممارسة الفوضى في Netflix من أدوات مثل Chaos Monkey إلى تجارب مهيكلة، وثّقها Casey Rosenthal وNora Jones.
- يقدم كثير من مزوّدي السحابة الآن خدمات حقن أعطال مُدارة مقصودة لأيام المحاكاة وتجارب الفوضى.

## أنماط ذات صلة

- [هندسة الفوضى](../هندسة-الفوضى/): التخصص التجريبي المستمر؛ وأيام المحاكاة شكله المجدول المتمركز حول الفريق.
- [قيادة الحوادث](../قيادة-الحوادث/): بنية الاستجابة التي يتمرن عليها يوم المحاكاة.
- [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/): صيغة المراجعة المستخدمة في الاستخلاص.
- [دليل التشغيل](../دليل-التشغيل/): يُتحقق منه، وكثيرًا ما يُصحح، أثناء التمرين.
- [تجاوز الفشل](../تجاوز-الفشل/): موضوع شائع لأيام المحاكاة، لأنه نادرًا ما يعمل في غيرها.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يعطي العتبات القابلة للقياس للفرضيات وشروط الإلغاء.
- [المراقبة الاصطناعية](../المراقبة-الاصطناعية/): تساعد في اكتشاف الأثر على المستخدم أثناء الحقن.
- [قاطع الدائرة](../قاطع-الدائرة/): آلية مرونة يستطيع يوم المحاكاة التحقق من سلوكها الحقيقي.

## المراجع وقراءات إضافية

- Jesse Robbins وKripa Krishnan وJohn Allspaw وTom Limoncelli، «Resilience Engineering: Learning to Embrace Failure»، ACM Queue، المجلد 10، العدد 9، 2012. <https://queue.acm.org/detail.cfm?id=2371297>
- Kripa Krishnan، «Weathering the Unexpected»، ACM Queue، المجلد 10، العدد 9، 2012. <https://queue.acm.org/detail.cfm?id=2371516>
- Casey Rosenthal وNora Jones، *Chaos Engineering: System Resiliency in Practice*، O'Reilly، 2020.
- «Principles of Chaos Engineering». <https://principlesofchaos.org/>
- Amazon Web Services، AWS Well-Architected Framework، ركيزة الموثوقية (أيام المحاكاة).
- Microsoft، «Architecture strategies for designing a reliability testing strategy»، Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/reliability-test>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 14، «Managing Incidents». <https://sre.google/sre-book/managing-incidents/>
- Wikipedia، «Chaos engineering». <https://en.wikipedia.org/wiki/Chaos_engineering>
