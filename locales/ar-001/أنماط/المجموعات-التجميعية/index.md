---
title: المجموعات التجميعية
slug: المجموعات-التجميعية
category: ai-and-ml
kind: pattern
summary: اجمع تنبؤات عدة نماذج مدرّبة لحل المسألة نفسها حتى تُلغي أخطاؤها الفردية بعضها جزئيًا ويصبح التنبؤ المجمّع أدق وأكثر استقرارًا من أي واحد منها.
aliases:
  - المجموعات التجميعية
  - التعلم التجميعي
  - تجميع النماذج
  - لجنة النماذج
  - Ensembles
  - Ensemble Learning
  - Model Ensembling
  - Committee of Models
tags:
  - machine-learning
  - model-training
  - bias-variance
  - accuracy
related:
  - التتالي
  - التقسيم-والتصويت
  - التعلم-بالنقل
  - نموذج-اللغة-الكبير-حَكَمًا
  - التقييم-المستمر-للنموذج
  - إصدارات-النماذج
  - الاستراتيجية
---
# المجموعات التجميعية

## ملخص

تدرّب المجموعة التجميعية عدة نماذج على المهمة نفسها وتجمع مخرجاتها، بالمتوسط، أو التصويت، أو بمجمِّع متعلَّم. ولأن النماذج المختلفة ترتكب أخطاء مختلفة، يكون المجموع عادةً أفضل من أفضل أعضائه. والعائلات الكلاسيكية الثلاث هي التكييس (bagging: نماذج كثيرة على بيانات معاد أخذ عيناتها، لتقليل التباين)، والتعزيز (boosting: نماذج مدرّبة بالتتابع لتصحيح أخطاء بعضها، لتقليل الانحياز)، والتكديس (stacking: نموذج من المستوى الثاني يتعلم كيف يجمع نماذج المستوى الأول).

## أسماء أخرى

[التعلم التجميعي](https://en.wikipedia.org/wiki/Ensemble_learning) (Ensemble learning)، وتجميع النماذج (model ensembling)، ولجنة النماذج (committee of models)، ومتوسط النماذج (model averaging).

## الغرض

تقليل خطأ التنبؤ، خاصة تباين النماذج عالية السعة وانحياز النماذج البسيطة، بجمع نماذج متعددة متنوعة بدلًا من البحث عن نموذج واحد هو الأفضل.

## المشكلة

يتنبأ فريق الإقراض لديك باحتمال تعثّر قرض شركة صغيرة خلال سنة. توجد ثلاثة نماذج. نموذج أشجار معززة بالتدرج على بيانات الطلبات يسجّل الأفضل إجمالًا. وانحدار لوجستي على بيانات مكتب الائتمان أضعف، لكنه ثابت ومعايَر جيدًا. وشبكة عصبية مدرّبة على تواريخ المعاملات بارعة مع الشركات ذات البيانات المصرفية الغنية ومتقلبة مع الشركات الجديدة.

لكل نموذج صورة إخفاق مختلفة. تفرط الأشجار في التخصيص لغرائب متقدمي العام الماضي؛ فأعد التدريب على عينة مختلفة قليلًا وتتحرك الدرجات الفردية عدة نقاط. ويفوّت الانحدار اللوجستي الأنماط غير الخطية. والشبكة ضاجّة مع المتقدمين ذوي الملفات الرقيقة. واختيار النموذج «الأفضل» يعني قبول نقاط ضعفه الخاصة، ويقول [توازن الانحياز والتباين](https://en.wikipedia.org/wiki/Bias%E2%80%93variance_tradeoff) إنه لا نموذج واحد يقف عند نقطة غداء مجاني.

بالنظر إلى أخطاء التحقق، تلاحظ أن النماذج كثيرًا ما تخطئ في متقدمين مختلفين. فحين تبالغ الأشجار في تقدير خطر، كثيرًا ما لا يفعل الانحدار ذلك. وذلك الخلاف معلومات تهدرها باختيار واحد.

## السياق والقوى المؤثرة

- **للأخطاء بنية.** يتحلل خطأ كل نموذج إلى انحياز (إخفاقات منهجية)، وتباين (حساسية لعينة التدريب)، وضجيج غير قابل للاختزال. وتهاجم التقنيات المختلفة أجزاء مختلفة.
- **التنوع هو ما يُثمر.** متوسط عشر نسخ من النموذج نفسه لا يكسب شيئًا. يجب أن يخطئ الأعضاء بشكل مختلف، عبر عينات بيانات، أو ميزات، أو خوارزميات، أو تهيئات عشوائية مختلفة.
- **الحساب وزمن الاستجابة يتضاعفان.** خمسة أعضاء تكلف خمسة أضعاف التدريب، وما لم تُقطَّر، خمسة أضعاف الاستدلال.
- **الشروح تصبح أصعب.** قد يطلب المنظمون والعملاء أسبابًا لقرار؛ واللجنة أصعب شرحًا من بطاقة درجات واحدة.
- **العمليات تتضاعف أيضًا.** يحتاج كل عضو مراقبة، وإعادة تدريب، وإصدارات، ويجب أن يبقوا متوافقين.
- **المعايرة مهمة للجمع.** متوسط الاحتمالات لا معنى له إلا إن كانت احتمالات كل عضو تعني تقريبًا الشيء نفسه.

## الحل

درّب عدة نماذج معقولة فرديًا ومتنوعة جماعيًا، ثم اجمع تنبؤاتها.

- **التكييس** ([التجميع بالإقلاع الذاتي](https://en.wikipedia.org/wiki/Bootstrap_aggregating)، bootstrap aggregating): درّب كل عضو على عينة إقلاع ذاتي (مسحوبة مع الإرجاع) من بيانات التدريب، ثم خذ المتوسط أو صوّت. وهذا يقلل التباين ويناسب المتعلمين غير المستقرين عاليي السعة مثل الأشجار العميقة. وتضيف [الغابات العشوائية](https://en.wikipedia.org/wiki/Random_forest) مجموعات فرعية عشوائية من الميزات عند كل انقسام لمزيد من التنوع.
- **[التعزيز](https://en.wikipedia.org/wiki/Boosting_(machine_learning))**: درّب متعلمين ضعفاء بالتتابع، يركز كلٌّ منهم على الأمثلة التي أخطأ فيها السابقون (AdaBoost) أو يوفّق الأخطاء المتبقية (التعزيز بالتدرج). وهذا يقلل الانحياز. والنتيجة نموذج جمعي واحد، ولهذا تبدو الأشجار المعززة بالتدرج نموذجًا واحدًا عمليًا.
- **التكديس** (التعميم المكدّس، stacked generalization): درّب نماذج أساسية غير متجانسة، ثم درّب نموذجًا فوقيًا على تنبؤاتها خارج الطيّة ليتعلم مقدار الثقة في كلٍّ منها، ربما بحسب المدخل.
- **المتوسط أو التصويت البسيط** عبر نماذج مدرّبة باستقلال، بما فيها عدة شبكات عميقة ببذور عشوائية مختلفة، هو أرخص تنويعة وكثيرًا ما يكون فعالًا بشكل مفاجئ.

المشاركون:

- **النماذج الأساسية (الأعضاء)**: كلٌّ منها مدرّب لحل المسألة كاملة.
- **مصدر التنوع**: إعادة أخذ العينات، أو المجموعات الفرعية من الميزات، أو الخوارزميات المختلفة، أو البذور المختلفة.
- **المجمِّع**: قاعدة متوسط، أو تصويت، أو نموذج فوقي مدرّب.
- **واجهة المجموعة**: تقدم اللجنة للمستدعين نموذجًا واحدًا.

## البنية

```mermaid
flowchart LR
  X[loan application] --> M1[gradient-boosted trees]
  X --> M2[logistic regression]
  X --> M3[neural network]
  M1 --> C{combiner}
  M2 --> C
  M3 --> C
  C --> Y[default probability]
  C --> U[disagreement score]
```

يتلقى كل عضو المدخل نفسه وينتج تنبؤه الخاص. ويدمجها المجمِّع، إما بقاعدة ثابتة أو بنموذج فوقي مدرّب على تنبؤات الأعضاء المحجوزة. ومنتج جانبي مفيد هو انتشار مخرجات الأعضاء، الذي يشير إلى مدى عدم يقين المجموعة بشأن هذا المدخل.

## مثال

تغلّف خدمة منح الدرجات أدناه ثلاثة نماذج ائتمان قائمة. وتدعم المتوسط الموزون والتكديس، حيث يُوفَّق نموذج فوقي لوجستي صغير على التنبؤات المحجوزة. وتبلّغ أيضًا عن خلاف الأعضاء، الذي يستخدمه سير عمل القروض لإرسال الطلبات غير المؤكدة إلى مكتتب.

```typescript
type LoanApplication = {
  applicantId: string;
  annualRevenue: number;
  yearsInBusiness: number;
  requestedAmount: number;
  bureauScore: number | null;
};

interface RiskModel {
  readonly name: string;
  predictDefault(app: LoanApplication): Promise<number>; // probability in [0, 1]
}

interface Combiner {
  combine(memberProbabilities: readonly number[]): number;
}

class WeightedAverage implements Combiner {
  constructor(private readonly weights: readonly number[]) {}
  combine(p: readonly number[]): number {
    const total = this.weights.reduce((a, b) => a + b, 0);
    return p.reduce((sum, v, i) => sum + v * this.weights[i], 0) / total;
  }
}

const logit = (p: number) => Math.log(Math.max(p, 1e-6) / Math.max(1 - p, 1e-6));
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

// Stacking: a logistic meta-model over member logits, fitted on held-out data.
class LogisticStacker implements Combiner {
  private constructor(private readonly coefficients: number[]) {}

  static fit(heldOut: readonly { members: number[]; defaulted: 0 | 1 }[], epochs = 500): LogisticStacker {
    const k = heldOut[0].members.length;
    const w = Array(k + 1).fill(0); // last entry is the intercept
    for (let e = 0; e < epochs; e++) {
      for (const row of heldOut) {
        const z = row.members.reduce((s, p, i) => s + w[i] * logit(p), w[k]);
        const err = sigmoid(z) - row.defaulted;
        row.members.forEach((p, i) => (w[i] -= 0.05 * (err * logit(p) + 0.01 * w[i])));
        w[k] -= 0.05 * err;
      }
    }
    return new LogisticStacker(w);
  }

  combine(p: readonly number[]): number {
    const k = p.length;
    return sigmoid(p.reduce((s, v, i) => s + this.coefficients[i] * logit(v), this.coefficients[k]));
  }
}

type EnsembleScore = {
  probability: number;
  disagreement: number; // standard deviation of member probabilities
  members: Record<string, number>;
};

class RiskEnsemble {
  constructor(
    private readonly members: readonly RiskModel[],
    private readonly combiner: Combiner,
  ) {}

  async score(app: LoanApplication): Promise<EnsembleScore> {
    const probabilities = await Promise.all(this.members.map((m) => m.predictDefault(app)));
    const mean = probabilities.reduce((a, b) => a + b, 0) / probabilities.length;
    const variance = probabilities.reduce((a, b) => a + (b - mean) ** 2, 0) / probabilities.length;
    return {
      probability: this.combiner.combine(probabilities),
      disagreement: Math.sqrt(variance),
      members: Object.fromEntries(this.members.map((m, i) => [m.name, probabilities[i]])),
    };
  }
}

// Stand-ins for deployed models, each with a different view of risk.
const trees: RiskModel = {
  name: 'gbt-application-v7',
  predictDefault: async (a) => sigmoid(-1.5 - 0.4 * a.yearsInBusiness + 2 * (a.requestedAmount / a.annualRevenue)),
};
const bureau: RiskModel = {
  name: 'logreg-bureau-v3',
  predictDefault: async (a) => (a.bureauScore === null ? 0.15 : sigmoid(4 - a.bureauScore / 150)),
};
const transactions: RiskModel = {
  name: 'nn-transactions-v12',
  predictDefault: async (a) => (a.yearsInBusiness < 1 ? 0.35 : 0.08),
};

const heldOut = [
  { members: [0.10, 0.12, 0.08], defaulted: 0 as const },
  { members: [0.62, 0.40, 0.55], defaulted: 1 as const },
  { members: [0.20, 0.05, 0.30], defaulted: 0 as const },
  { members: [0.45, 0.50, 0.70], defaulted: 1 as const },
  { members: [0.30, 0.20, 0.40], defaulted: 0 as const },
  { members: [0.25, 0.30, 0.35], defaulted: 1 as const },
];

const ensemble = new RiskEnsemble([trees, bureau, transactions], LogisticStacker.fit(heldOut));
const result = await ensemble.score({
  applicantId: 'biz-88231',
  annualRevenue: 420_000,
  yearsInBusiness: 0.5,
  requestedAmount: 150_000,
  bureauScore: null,
});

const needsUnderwriter = result.disagreement > 0.12 || result.probability > 0.3;
console.log(result, needsUnderwriter ? 'route to underwriter' : 'auto-decision');

// A simpler alternative when no held-out data is available yet.
const averaged = new RiskEnsemble([trees, bureau, transactions], new WeightedAverage([2, 1, 1]));
console.log((await averaged.score({ applicantId: 'biz-1', annualRevenue: 1_000_000, yearsInBusiness: 6, requestedAmount: 80_000, bureauScore: 720 })).probability);
```

يُوفَّق المكدِّس على تنبؤات أجراها الأعضاء على بيانات لم يتدرب عليها أيٌّ منهم. وتوفيقه على تنبؤات مجموعة التدريب سيعلّمه الثقة في العضو الأكثر إفراطًا في التخصيص. والصفوف الستة المحجوزة هنا لإبقاء المثال قصيرًا فقط؛ وعمليًا تستخدم الآلاف، عادةً من [التحقق المتقاطع بـk طيّة](https://en.wikipedia.org/wiki/Cross-validation_(statistics)). ويعمل الأعضاء بالتزامن عبر `Promise.all`، فيكون زمن الاستجابة زمن أبطأ عضو لا المجموع.

## متى تستخدمه

- تحسينات الدقة بنسبة أو اثنتين تساوي مالًا حقيقيًا، كما في الائتمان، والاحتيال، والإعلانات، وترتيب البحث.
- أفضل نموذج منفرد لديك عالي التباين: تتحول تنبؤاته بشكل ملحوظ حين يُعاد تدريبه على عينة أو بذرة جديدة.
- لديك أصلًا عدة نماذج لائقة ومختلفة (مثلًا، من فرق أو مصادر بيانات مختلفة) ويجب أن تختار بينها.
- تريد إشارة عدم يقين رخيصة: خلاف الأعضاء بديل عملي لـ«هذا المدخل غير عادي».
- مسائل جدولية تكون فيها الأشجار المعززة بالتدرج أو الغابات العشوائية الافتراض؛ فأنت تستخدم مجموعة تجميعية أصلًا، وضبطها هو العمل الرئيسي.

## متى لا تستخدمه

- لا تستطيع ميزانيات زمن الاستجابة أو الكلفة استيعاب عدة نماذج لكل طلب؛ فكّر في [تقطير المعرفة](https://en.wikipedia.org/wiki/Knowledge_distillation) إلى نموذج واحد، أو [التتالي](../التتالي/) الذي لا يستدعي النماذج المكلفة إلا عند الحاجة.
- يجب شرح القرارات للمنظمين أو العملاء برموز أسباب بسيطة، ومكسب المجموعة لا يبرر عبء الشرح.
- الأعضاء مترابطون بشدة (البيانات نفسها، والميزات نفسها، والخوارزمية نفسها)؛ فتدفع عدة مرات مقابل التنبؤ نفسه تقريبًا.
- المسألة محدودة بجودة البيانات أو ضجيج الوسوم لا بتباين النموذج؛ فجمع النماذج لا يصلح الوسوم الخاطئة.
- تختار نموذجًا مختلفًا لكل مدخل؛ فذلك توجيه، كما في [توجيه نماذج اللغة الكبيرة](../توجيه-نماذج-اللغة-الكبيرة/) أو [التتالي](../التتالي/)، لا مجموعة تجميعية، حيث يجيب كل عضو عن كل سؤال.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| عادةً أدق من أي عضو منفرد | تتضاعف كلفة التدريب والاستدلال |
| تقلل التباين (التكييس) أو الانحياز (التعزيز) | أصعب شرحًا وتدقيقًا |
| تنبؤات أكثر استقرارًا عبر إعادات التدريب | نواتج أكثر لإعطائها إصدارات، ومراقبتها، وإبقائها متوافقة |
| يعطي خلاف الأعضاء إشارة عدم يقين | تتقلص المكاسب بحدة حين يترابط الأعضاء |
| تتيح للفرق جمع نماذج من مصادر بيانات مختلفة | يضيف التكديس نموذجًا آخر قد يفرط في التخصيص |

التوتر المحوري بين الدقة والبساطة. تفوز المجموعات التجميعية بالمعايير والمسابقات بموثوقية، ولهذا هي في كل مكان في تعلم الآلة الجدولي. لكن كل عضو شيء آخر قد ينجرف، أو ينكسر، أو يحتاج شرحًا. فاسأل كم من المكسب ينجو في الإنتاج، بعد ميزانيات زمن الاستجابة والكلفة التشغيلية، قبل الالتزام. وكثيرًا ما يلتقط نموذج معزز بالتدرج مضبوط جيدًا، وهو داخليًا مجموعة تجميعية، مع شريك غير متجانس واحد على الأكثر، معظم الفائدة.

## ملاحظات التنفيذ

- **هندس التنوع.** نوّع البيانات (الإقلاع الذاتي، والنوافذ الزمنية)، والميزات، والخوارزميات، والبذور. وقِس الترابط الثنائي لأخطاء الأعضاء على بيانات التحقق؛ فالأعضاء الذين يتفقون على كل شيء تقريبًا يضيفون القليل.
- **عايِر قبل أخذ المتوسط.** طبّق [المعايرة](https://en.wikipedia.org/wiki/Calibration_(statistics)) مثل تحجيم Platt أو الانحدار المتساوي التوتر على كل عضو، أو دع مكدِّسًا يتعلم الترجيح.
- **كدّس على التنبؤات خارج الطيّة فقط.** التسرب من تنبؤات مجموعة التدريب هو خلل التكديس الكلاسيكي.
- **أعطِ المجموعة إصدارًا وحدةً واحدة.** استبدال عضو واحد يغيّر معنى أوزان المكدِّس؛ فأعد تدريب المجمِّع وانشر إصدار مجموعة جديدًا عبر [إصدارات النماذج](../إصدارات-النماذج/).
- **تدهور بسلاسة.** قرر مسبقًا ما يحدث إن انتهت مهلة عضو: أسقطه وأعد توحيد الأوزان، أو أفشل الطلب.
- **راقب الأعضاء فرديًا.** [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/) لكل عضو يلتقط العضو الذي انجرف بينما يبدو متوسط المجموعة جيدًا.
- **فكّر في التقطير** حين تهم كلفة التقديم: درّب نموذج طالب واحدًا ليحاكي مخرجات المجموعة.

## استخدامات معروفة

- الغابات العشوائية (Breiman، 2001) ومكتبات الأشجار المعززة بالتدرج مثل XGBoost وLightGBM وCatBoost، الأدوات المعيارية للبيانات الجدولية.
- توفر scikit-learn `BaggingClassifier`، و`RandomForestClassifier`، و`GradientBoostingClassifier`، و`VotingClassifier`، و`StackingClassifier`.
- فاز بجائزة Netflix عام 2009 فريق مزج حله عددًا كبيرًا من النماذج.
- تبلّغ معايير تصنيف الصور روتينيًا عن نتائج من مجموعات شبكات مدرّبة ببذور أو معماريات مختلفة.

## أنماط ذات صلة

- [التتالي](../التتالي/): يستخدم أيضًا عدة نماذج، لكنه يستدعيها بالتتابع ويتوقف مبكرًا؛ والمجموعات التجميعية تستدعي كل الأعضاء لكل مدخل.
- [التقسيم والتصويت](../التقسيم-والتصويت/): النظير في سير عمل نماذج اللغة الكبيرة، يشغّل عدة استدعاءات نماذج بالتوازي ويصوّت على النتيجة.
- [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/): يستخدم نموذجًا واحدًا لتقييم مخرج آخر بدلًا من جمع إجابات مستقلة.
- [التعلم بالنقل](../التعلم-بالنقل/): عدة تنويعات مضبوطة ضبطًا دقيقًا لنموذج مدرّب مسبقًا واحد مصدر شائع لأعضاء المجموعة.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يراقب كل عضو والمخرج المجمّع في الإنتاج.
- [إصدارات النماذج](../إصدارات-النماذج/): تتتبع الأعضاء والمجمِّع إصدارًا واحدًا قابلًا للنشر.
- [الاستراتيجية](../الاستراتيجية/): المجمِّع كائن استراتيجية؛ والمتوسط، والتصويت، والتكديس قابلة للتبادل.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020. يصف المجموعات التجميعية ضمن أنماط تمثيل المسائل. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Thomas G. Dietterich، «Ensemble Methods in Machine Learning»، في *Multiple Classifier Systems* (MCS 2000)، Lecture Notes in Computer Science 1857، Springer، 2000. <https://doi.org/10.1007/3-540-45014-9_1>
- Leo Breiman، «Bagging Predictors»، *Machine Learning* 24، 1996. <https://doi.org/10.1007/BF00058655>
- Leo Breiman، «Random Forests»، *Machine Learning* 45، 2001. <https://doi.org/10.1023/A:1010933404324>
- David H. Wolpert، «Stacked Generalization»، *Neural Networks* 5(2)، 1992. <https://doi.org/10.1016/S0893-6080(05)80023-1>
- Tianqi Chen وCarlos Guestrin، «XGBoost: A Scalable Tree Boosting System»، KDD، 2016. <https://arxiv.org/abs/1603.02754>
- Geoffrey Hinton وOriol Vinyals وJeff Dean، «Distilling the Knowledge in a Neural Network»، 2015. <https://arxiv.org/abs/1503.02531>
- توثيق scikit-learn، «Ensembles: Gradient boosting, random forests, bagging, voting, stacking». <https://scikit-learn.org/stable/modules/ensemble.html>
- Wikipedia، «Ensemble learning». <https://en.wikipedia.org/wiki/Ensemble_learning>
