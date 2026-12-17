---
title: مخزن الميزات
slug: مخزن-الميزات
category: ai-and-ml
kind: pattern
summary: عرّف ميزات تعلم الآلة مرة واحدة، واحسبها في مكان واحد، وقدّم القيم نفسها للتدريب تاريخًا صحيحًا عند نقطة زمنية وللإنتاج عمليات بحث منخفضة زمن الاستجابة.
aliases:
  - مخزن الميزات
  - منصة الميزات
  - Feature Store
  - Feature Platform
tags:
  - machine-learning
  - mlops
  - data-engineering
  - feature-engineering
related:
  - التحويل-ml
  - خط-أنابيب-تعلم-الآلة
  - التضمينات
  - إصدارات-النماذج
  - دالة-الخدمة-عديمة-الحالة
  - الخدمة-على-دفعات
  - معمارية-لامدا
  - العرض-المجسّد
---
# مخزن الميزات

## ملخص

مخزن الميزات نظام مشترك يملك تعريفات ميزات تعلم الآلة، ويحسبها، ويقدمها عبر واجهتين: مخزن دون اتصال يعيد القيم التاريخية لبناء مجموعات التدريب، ومخزن متصل يعيد أحدث القيم للتنبؤات الحية في أجزاء من الثانية. ولأن الاثنين يقرآن من التعريفات نفسها، يرى النموذج الميزات نفسها في التدريب وفي الإنتاج، وتستطيع الفرق إعادة استخدام الميزات بدلًا من إعادة بنائها.

## أسماء أخرى

منصة الميزات (Feature Platform). وتستخدم بعض المؤسسات «مخزن الميزات» لطبقة التخزين فقط و«منصة الميزات» للنظام كاملًا، بما فيه الحساب والسجل.

## الغرض

فصل هندسة الميزات عن تطوير النماذج، وضمان الاتساق بين الميزات التي دُرّب عليها النموذج والميزات التي يتلقاها عند التقديم، وجعل الميزات قابلة للاكتشاف وإعادة الاستخدام عبر الفرق والنماذج.

## المشكلة

تشغّل شركة مدفوعات نموذج احتيال يمنح درجة لكل معاملة بطاقة قبل التفويض. ومن أقوى [ميزاته](https://en.wikipedia.org/wiki/Feature_(machine_learning)) اثنتان: «عدد المعاملات التي أجرتها هذه البطاقة في الساعة الأخيرة» و«متوسط المبلغ الذي أنفقه هذا العميل في آخر 30 يومًا».

حسبهما عالم البيانات الذي بنى النموذج في دفتر ملاحظات بـSQL على مستودع البيانات. ولشحن النموذج، أعاد مهندس واجهة خلفية تنفيذهما في خدمة التفويض بـTypeScript، قارئًا من قاعدة بيانات المعاملات. وبعد ستة أشهر، الدقة دون اتصال ممتازة والدقة في الإنتاج متواضعة. ويكشف التحقيق ثلاث مشكلات:

- عدّ SQL المعاملات المرفوضة؛ والخدمة لا تعدّها. وهذا انحراف بين التدريب والتقديم: اسم الميزة نفسه، وحسابان مختلفان.
- حسب استعلام التدريب «المتوسط في آخر 30 يومًا» باستخدام المستودع كما كان يوم تشغيل الاستعلام، لا كما كان عند الطابع الزمني لكل معاملة. فللمعاملات الأقدم، تضمنت الميزة مشتريات حدثت *بعدها*. وتعلّم النموذج من معلومات ما كان ليملكها أبدًا وقت التنبؤ، وهو شكل من [التسرب](https://en.wikipedia.org/wiki/Leakage_(machine_learning)).
- وفي الأثناء بنى فريق استردادات المبالغ «المعاملات في الساعة الأخيرة» الخاصة به بتعريف ثالث، ولدى فريق التسويق رابع.

كل مشكلة إخفاق في الانضباط، لكنها تتكرر لأن المعمارية تجعلها سهلة. فالميزات كود بلا مالك، تُحسب مرتين بلغتين، على مصدري بيانات، بلا مفهوم مشترك للزمن.

## السياق والقوى المؤثرة

- **التدريب والتقديم يحتاجان أنماط وصول مختلفة.** يريد التدريب أشهرًا من التاريخ لملايين الكيانات دفعة واحدة؛ ويريد التقديم حفنة من القيم الحالية لكيان واحد في بضعة أجزاء من الثانية.
- **صحة الزمن مهمة.** يجب أن يرى كل مثال تدريب قيم الميزات كما كانت عند طابعه الزمني، وإلا كذبت المقاييس دون اتصال.
- **بناء الميزات مكلف ومشاركتها قيّمة.** يتطلب المجمّع الجيد جهدًا حقيقيًا؛ وإعادة بنائه لكل فريق تهدر ذلك الجهد وتضاعف التعريفات.
- **الحداثة متفاوتة.** بعض الميزات تتغير كل ساعة (سرعة الإنفاق)، وبعضها يوميًا (عمر الحساب)، وبعضها في الوقت الحقيقي (المعاملات في الدقيقة الأخيرة).
- **المنصات تكلف.** مخزن الميزات بنية تحتية بتخزين، وخطوط أنابيب، واحتياجات مناوبة. وقد لا تسترد الفرق الصغيرة كلفته.

## الحل

اجعل تعريف الميزة وحدة العمل. يسمّي تعريف الميزة كيانًا (بطاقة، أو عميل، أو تاجر)، وحسابًا، ومتطلب حداثة، ومدة صلاحية. وتشغّل المنصة الحساب وتكتب النتائج بطوابع زمنية في مخزن دون اتصال. وتنسخ مهمة تجسيد أحدث قيمة لكل كيان إلى مخزن متصل. وتطلب مهام التدريب الميزات عبر ربط صحيح عند نقطة زمنية؛ ويطلبها كود التقديم بمفتاح الكيان.

المشاركون:

- **سجل الميزات**: فهرس تعريفات الميزات، ومالكيها، وكياناتها، ومخططاتها، ونسبها. وهو كيف تكتشف الفرق الميزات وتعيد استخدامها.
- **محرك التحويل**: مهام دفعية، أو معالجات تدفق، أو دوال عند الطلب تحسب قيم الميزات من البيانات الخام.
- **المخزن دون اتصال**: مخزن عمودي أو مستودع لقيم الميزات ذات الطوابع الزمنية، يُستخدم للتدريب ومنح الدرجات الدفعي.
- **المخزن المتصل**: مخزن مفتاح وقيمة منخفض زمن الاستجابة يحمل أحدث قيمة لكل كيان وميزة، يُستخدم للاستدلال في الوقت الحقيقي.
- **الربط عند نقطة زمنية**: عملية الاسترجاع التي تعيد، لكل صف تدريب بمفتاح كيان وطابع زمني للحدث، أحدث قيمة ميزة طابعها الزمني عند الحدث أو قبله وضمن مدة الصلاحية.
- **التجسيد**: العملية التي تبقي المخزن المتصل متزامنًا مع المخزن دون اتصال أو مع التدفق.

مخزن الميزات قريب وثيق لنمط [التحويل (ML)](../التحويل-ml/). يبقي التحويل المعالجة المسبقة متطابقة بتغليفها مع النموذج. ويبقي مخزن الميزات الميزات متطابقة بحسابها مرة خارج أي نموذج وتقديمها لنماذج كثيرة. وتستخدم أنظمة كثيرة الاثنين: مجمّعات مشتركة من المخزن، وتحجيم وترميز خاصان بالنموذج في تحويل النموذج نفسه.

## البنية

```mermaid
flowchart LR
    R[(Raw events and tables)] --> T[Transformation engine<br/>batch and streaming]
    REG[Feature registry] -.definitions.-> T
    T --> OFF[(Offline store<br/>timestamped history)]
    T --> ON[(Online store<br/>latest values)]
    OFF -- materialize --> ON
    OFF -- point-in-time join --> TR[Training job]
    TR --> M[Model]
    ON -- lookup by entity key --> S[Serving function]
    M --> S
```

تقود تعريفات الميزات في السجل محرك التحويل، الذي يكتب القيم ذات الطوابع الزمنية في المخزن دون اتصال والقيم الحالية في المخزن المتصل (مباشرة من التدفقات، أو بالتجسيد من المخزن دون اتصال). ويقرأ التدريب التاريخ عبر الربط عند نقطة زمنية، فيرى كل مثال العالم كما كان. ويقرأ التقديم أحدث القيم بالمفتاح. ويتشارك المساران التعريفات، فالاسم نفسه يعني دائمًا الحساب نفسه. والانقسام بين مسار دفعي ومسار تدفقي يردد صدى [معمارية لامدا](../معمارية-لامدا/).

## مثال

يُظهر المثال جانب التطبيق لمخزن ميزات صغير لنموذج الاحتيال: تعريفات ميزات ذات أنواع، وربطًا عند نقطة زمنية على التاريخ دون اتصال، وخطوة تجسيد، وبحثًا متصلًا يُستخدم أثناء التفويض. وفي الإنتاج سيكون المخزن دون اتصال جدول مستودع أو بحيرة بيانات، والمخزن المتصل قاعدة بيانات مفتاح وقيمة، والتحويلات مهام Spark، أو SQL، أو تدفق.

```typescript
export type EntityKey = string;

export interface FeatureDefinition {
  name: string;           // e.g. "card.txn_count_1h"
  entity: "card" | "customer" | "merchant";
  ttlMs: number;          // older values are treated as missing
  defaultValue: number;
  owner: string;
  description: string;
}

export interface FeatureRow {
  feature: string;
  entity: EntityKey;
  eventTime: number;      // when the value became true
  value: number;
}

export class FeatureRegistry {
  private readonly defs = new Map<string, FeatureDefinition>();

  register(def: FeatureDefinition): void {
    if (this.defs.has(def.name)) throw new Error(`Feature ${def.name} already registered`);
    this.defs.set(def.name, def);
  }

  get(name: string): FeatureDefinition {
    const def = this.defs.get(name);
    if (!def) throw new Error(`Unknown feature ${name}`);
    return def;
  }
}

export class OfflineStore {
  private readonly history = new Map<string, FeatureRow[]>(); // key: feature|entity, sorted by eventTime

  constructor(private readonly registry: FeatureRegistry) {}

  append(rows: FeatureRow[]): void {
    for (const row of rows) {
      const key = `${row.feature}|${row.entity}`;
      const list = this.history.get(key) ?? [];
      list.push(row);
      list.sort((a, b) => a.eventTime - b.eventTime);
      this.history.set(key, list);
    }
  }

  /** Latest value at or before asOf and within TTL: never a value from the future. */
  valueAsOf(feature: string, entity: EntityKey, asOf: number): number {
    const def = this.registry.get(feature);
    const list = this.history.get(`${feature}|${entity}`) ?? [];
    let lo = 0, hi = list.length - 1, found: FeatureRow | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].eventTime <= asOf) { found = list[mid]; lo = mid + 1; } else hi = mid - 1;
    }
    return found && asOf - found.eventTime <= def.ttlMs ? found.value : def.defaultValue;
  }

  pointInTimeJoin<T extends { entity: EntityKey; timestamp: number }>(
    labels: T[],
    features: string[],
  ): (T & Record<string, number>)[] {
    return labels.map((row) => {
      const values: Record<string, number> = {};
      for (const f of features) values[f] = this.valueAsOf(f, row.entity, row.timestamp);
      return { ...row, ...values };
    });
  }

  latest(feature: string): FeatureRow[] {
    return [...this.history.entries()]
      .filter(([key]) => key.startsWith(`${feature}|`))
      .map(([, rows]) => rows[rows.length - 1]);
  }
}

export interface OnlineStore {
  put(feature: string, entity: EntityKey, value: number, eventTime: number): Promise<void>;
  getMany(features: string[], entity: EntityKey): Promise<Map<string, { value: number; eventTime: number }>>;
}

export async function materialize(offline: OfflineStore, online: OnlineStore, features: string[]): Promise<void> {
  for (const feature of features) {
    for (const row of offline.latest(feature)) {
      await online.put(feature, row.entity, row.value, row.eventTime);
    }
  }
}
```

ثم يستخدم التدريب والتقديم أسماء الميزات نفسها، عبر المسارين المختلفين.

```typescript
declare const registry: FeatureRegistry;
declare const offline: OfflineStore;
declare const online: OnlineStore;
declare const fraudModel: { score(features: Record<string, number>): number };

const HOUR = 3_600_000;
registry.register({
  name: "card.txn_count_1h", entity: "card", ttlMs: 2 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Authorized and declined transactions on the card in the last hour",
});
registry.register({
  name: "card.avg_amount_30d", entity: "card", ttlMs: 48 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Mean authorized amount in USD over the trailing 30 days",
});

const FRAUD_FEATURES = ["card.txn_count_1h", "card.avg_amount_30d"];

// Training: each labeled transaction sees features as of its own timestamp.
interface LabeledTxn { entity: string; timestamp: number; amount: number; isFraud: boolean }
export function buildTrainingSet(labels: LabeledTxn[]) {
  return offline.pointInTimeJoin(labels, FRAUD_FEATURES);
}

// Serving: the authorization path reads the latest values by card id.
export async function scoreAuthorization(cardId: string, amount: number, now = Date.now()): Promise<number> {
  const stored = await online.getMany(FRAUD_FEATURES, cardId);
  const features: Record<string, number> = { amount };
  for (const name of FRAUD_FEATURES) {
    const def = registry.get(name);
    const hit = stored.get(name);
    features[name] = hit && now - hit.eventTime <= def.ttlMs ? hit.value : def.defaultValue;
  }
  return fraudModel.score(features);
}
```

لاحظ أن مدة الصلاحية (TTL) والقيمة الافتراضية تأتيان من السجل في المسارين. فإن تأخر تدفق وصارت قيمة قديمة، يعود التقديم إلى القيمة الافتراضية نفسها التي استخدمها التدريب للتاريخ المفقود، بدلًا من تغذية النموذج بصمت برقم قديم.

## متى تستخدمه

- تحتاج عدة نماذج أو فرق ميزات متداخلة، مثل مجمّعات العملاء، أو التجار، أو المنتجات.
- تُجري النماذج تنبؤات في الوقت الحقيقي من ميزات مكلفة الحساب على مسار الطلب (العدّ المتدحرج، ومتوسطات النوافذ الطويلة، والتضمينات).
- رأيت، أو تخشى، انحرافًا بين التدريب والتقديم من منطق ميزات مكرر.
- تحتاج بيانات التدريب صحة عند نقطة زمنية لأن الوسوم تصل بعد الأحداث بزمن طويل (الاحتيال، والتسرب، ومخاطر الائتمان).
- تحتاج حوكمة: نسبًا، وملكية، وتحكمًا في الوصول للميزات المبنية من بيانات حساسة.

## متى لا تستخدمه

- نموذج واحد بميزات قليلة تُحسب من الطلب نفسه. غلّف المنطق مع النموذج باستخدام [التحويل (ML)](../التحويل-ml/).
- منح درجات دفعي فقط حيث يشغّل التدريب ومنح الدرجات SQL نفسه في المستودع نفسه. فاستعلام مختبر جيدًا و[الخدمة على دفعات](../الخدمة-على-دفعات/) يكفيان.
- التجريب المبكر، حين لا تعرف بعد أي الميزات مهمة. أضفِ الطابع الرسمي لاحقًا، حين تستقر الميزات.
- فريق صغير بلا قدرة على تشغيل منصة أخرى ذات حالة. فقد يخدم عرض مُدار أو جداول بسيطة باصطلاحات واضحة أفضل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعريف واحد لكل ميزة، يُستخدم في التدريب والتقديم | منصة كبيرة للبناء أو الشراء، وللتشغيل |
| يمنع الربط عند نقطة زمنية التسرب في بيانات التدريب | تضيف الميزات التدفقية تعقيدًا وأنماط فشل |
| وصول منخفض زمن الاستجابة إلى الميزات للاستدلال المتصل | يضيف المخزن المتصل كلفة واعتمادًا آخر على مسار الطلب |
| تصبح الميزات قابلة للاكتشاف وإعادة الاستخدام | تحتاج الميزات المشتركة ملكية وإدارة تغيير، وإلا كسر تغيير فريق نموذج فريق آخر |
| نسب ومراقبة لحداثة الميزات وانجرافها | قد يشجع على تضخم الميزات إن لم يُتقاعد شيء |

التوتر المحوري بين الاتساق المشترك من جهة واستقلالية الفرق وسرعتها من جهة أخرى. تركيز الميزات يزيل المنطق المكرر والانحراف، لكن كل ميزة مشتركة تصبح واجهة تعتمد عليها فرق أخرى، وهو ما يبطئ التغيير. عامل الميزات كواجهات برمجية عامة: أعطها إصدارات، وأعطها مالكين، وأوقفها عمدًا، ودع الفرق تبقي الميزات التجريبية خاصة حتى تستحق المشاركة.

## ملاحظات التنفيذ

- **خزّن زمن الحدث، لا زمن المعالجة.** لا ينجح الربط عند نقطة زمنية إلا إذا حملت كل قيمة الزمن الذي صارت فيه صحيحة.
- **استخدم مدد الصلاحية.** القيمة الأقدم من مدة صلاحيتها ينبغي معاملتها مفقودة، في التدريب والتقديم على السواء.
- **أعطِ التعريفات إصدارات.** تغيير الحساب ينشئ إصدارًا جديدًا للميزة؛ وتواصل النماذج القديمة قراءة القديم حتى يُعاد تدريبها.
- **املأ رجعيًا بحذر.** حين تضيف ميزة، احسب التاريخ لنافذة التدريب. وانتبه إلى أن القيم المملوءة رجعيًا يجب ألا تستخدم بيانات وصلت بعد زمن الحدث الذي تدّعيه.
- **راقب الحداثة والانحراف.** نبّه حين يتأخر التجسيد، وقارن توزيعات الميزات المتصلة بتوزيعات التدريب لالتقاط الانجراف.
- **سجّل الميزات المقدّمة.** تسجيل الميزات الدقيقة المستخدمة لكل تنبؤ يعطيك بيانات تدريب خالية من الانحراف للنموذج التالي.
- **أبقِ الميزات عند الطلب منفصلة.** القيم التي تعتمد على الطلب نفسه (مبلغ المعاملة) تُحسب وقت الطلب؛ والمجمّعات المحسوبة مسبقًا وحدها مكانها المخزن.
- **التضمينات تناسب أيضًا.** [التضمينات](../التضمينات/) المحسوبة مسبقًا للمستخدمين والعناصر نوع ميزة شائع.

## استخدامات معروفة

- تضمنت منصة Michelangelo في Uber، الموصوفة في 2017، مخزن ميزات مركزيًا تنشئ فيه الفرق ميزات قانونية وتتشاركها، مع بيانات دون اتصال في بحيرة بيانات HDFS يُستعلم عنها عبر Spark وHive وميزات متصلة محسوبة مسبقًا مخزنة في Cassandra.
- Feast مخزن ميزات مفتوح المصدر بمخازن دون اتصال ومتصلة، وسجل، وربط عند نقطة زمنية.
- تقدم منصات تعلم الآلة السحابية الكبرى، ومنها Google Vertex AI وAmazon SageMaker وDatabricks، مخازن ميزات مُدارة.
- تقدم Tecton منصة ميزات تجارية أسسها أعضاء من فريق Michelangelo.

## أنماط ذات صلة

- [التحويل (ML)](../التحويل-ml/): يبقي المعالجة المسبقة متسقة بتغليفها مع النموذج؛ ويفعل مخزن الميزات ذلك بمشاركة الميزات المحسوبة عبر النماذج.
- [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/): ينسّق مهام التدريب التي تقرأ من المخزن دون اتصال.
- [التضمينات](../التضمينات/): نوع شائع من الميزات المخزنة.
- [إصدارات النماذج](../إصدارات-النماذج/): يجب ربط النماذج بإصدارات الميزات التي دُرّبت عليها.
- [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/): مسار التنبؤ المتصل الذي يقرأ من المخزن المتصل.
- [الخدمة على دفعات](../الخدمة-على-دفعات/): تقرأ المخزن دون اتصال لمنح الدرجات بالجملة.
- [معمارية لامدا](../معمارية-لامدا/): شكل الدفعات مع التدفق الذي تتبعه خطوط أنابيب ميزات كثيرة.
- [العرض المجسّد](../العرض-المجسّد/): المخزن المتصل فعليًا عرض مجسّد لأحدث قيم الميزات.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 6، «Reproducibility Design Patterns». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeremy Hermann وMike Del Balso، «Meet Michelangelo: Uber's Machine Learning Platform»، مدونة Uber Engineering، 2017. <https://www.uber.com/blog/michelangelo-machine-learning-platform/>
- D. Sculley وآخرون، «Hidden Technical Debt in Machine Learning Systems»، Advances in Neural Information Processing Systems 28 (NeurIPS 2015). <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Chip Huyen، *Designing Machine Learning Systems*، O'Reilly Media، 2022.
- توثيق Feast. <https://docs.feast.dev/>
- توثيق Feast، «Point-in-time joins». <https://docs.feast.dev/getting-started/concepts/point-in-time-joins>
- Wikipedia، «Leakage (machine learning)». <https://en.wikipedia.org/wiki/Leakage_(machine_learning)>
