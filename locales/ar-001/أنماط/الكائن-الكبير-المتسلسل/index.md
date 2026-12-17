---
title: الكائن الكبير المتسلسل
slug: الكائن-الكبير-المتسلسل
category: enterprise-application
kind: pattern
summary: احفظ رسمًا من الكائنات بتسلسله في كائن كبير واحد، نصي أو ثنائي، مخزن في عمود واحد من صف مالكه.
aliases:
  - الكائن الكبير المتسلسل
  - عمود JSON
  - عمود المستند
  - Serialized LOB
  - Serialized Large Object
  - JSON Column
  - Document Column
tags:
  - object-relational-mapping
  - persistence
  - serialization
  - relational-databases
related:
  - القيمة-المضمّنة
  - التخطيط-التابع
  - تخطيط-المفتاح-الأجنبي
  - نموذج-الكيان-والسمة-والقيمة
  - الاستمرارية-متعددة-اللغات
  - كائن-القيمة
  - التوسيع-والتقليص
  - مُخطِّط-البيانات
---
# الكائن الكبير المتسلسل

## ملخص

يخزّن الكائن الكبير المتسلسل عنقودًا كاملًا من الكائنات في عمود قاعدة بيانات واحد. فبدلًا من نشر بنية متداخلة عبر جداول كثيرة، يجري المخطِّط [تسلسلها](https://en.wikipedia.org/wiki/Serialization) إلى كائن كبير واحد (LOB)، إما ثنائي ([BLOB](https://en.wikipedia.org/wiki/Binary_large_object)) أو نصي ([CLOB](https://en.wikipedia.org/wiki/Character_large_object)، أو اليوم عادةً عمود JSON)، ويفك تسلسلها عند التحميل. وتتخلى عن القدرة على الاستعلام داخل البنية بـSQL عادي مقابل مخطط ومخطِّط أبسط بكثير.

## أسماء أخرى

الكائن الكبير المتسلسل. وفي قواعد البيانات العلائقية الحديثة الشكل الشائع عمود JSON (`jsonb` في PostgreSQL، و`JSON` في MySQL)، يُسمّى أحيانًا عمود المستند.

## الغرض

حفظ رسم كائنات معقد، أو متداخل بعمق، أو غير منتظم يقرؤه التطبيق ويكتبه دائمًا وحدةً، دون ربط كل صنف من أصنافه بجداول.

## المشكلة

يتيح منتج ذكاء أعمال لكل مستخدم بناء لوحات معلومات. للوحة صفوف؛ ولكل صف لوحات فرعية؛ ولكل لوحة فرعية نوع (مخطط، أو جدول، أو بلاطة مؤشر أداء، أو ملاحظة نصية) وإعدادات خاصة بالنوع: للمخطط مقياس، وتجميع، ونافذة زمنية، وقائمة ألوان سلاسل؛ وللملاحظة النصية Markdown؛ ولبلاطة المؤشر عتبات. ويمكن أن تحتوي اللوحات الفرعية مجموعات تبويب متداخلة بلوحات أكثر داخلها. ويضيف مديرو المنتج نوع لوحة جديدًا كل بضعة أسابيع.

ربط هذا بجداول بائس. تحتاج `dashboard_rows`، و`dashboard_panels`، وطريقة لتخزين الإعدادات الخاصة بالنوع (تخطيط وراثة لكل نوع لوحة، أو جدول متناثر من الأعمدة القابلة للفراغ)، ومفتاحًا أجنبيًا ذاتي الإشارة لمجموعات التبويب المتداخلة، وأعمدة ترتيب في كل مكان، وترحيلًا لكل نوع لوحة جديد. ويستغرق تحميل لوحة واحدة نصف دزينة من الاستعلامات أو ربطًا كبيرًا، وحفظها يعني مقارنة شجرة.

في الأثناء لا يطرح التطبيق أبدًا على قاعدة البيانات سؤالًا عن اللوحات الفرعية. لا أحد يشغّل «أوجد كل بلاطات المؤشر بعتبة حمراء فوق 90». والعمليات الوحيدة «حمّل اللوحة 42» و«احفظ اللوحة 42». فكل تلك البنية العلائقية لن تشتري شيئًا.

## السياق والقوى المؤثرة

- **البنية شجرة أو رسم يملكه كيان واحد.** ليست لأجزائها حياة خارج المالك.
- **البنية غير منتظمة وتتغير كثيرًا.** تحمل أنواع العقد المختلفة حقولًا مختلفة، وتظهر أنواع جديدة بانتظام.
- **تُقرأ وتُكتب كلًّا.** لا يحتاج أي استعلام، أو تقرير، أو ربط إلى النظر داخلها.
- **ترحيلات المخطط مكلفة.** يلمس كل تغيير في تخطيط جدول لكل عقدة مخطط قاعدة البيانات، كثيرًا في الإنتاج.
- **البيانات المعتمة صعبة العمل.** لا يمكن تقييد البيانات داخل الكائن الكبير، أو فهرستها، أو ربطها افتراضيًا، ويصبح التحليل المخصص أصعب.
- **الصيغ المتسلسلة تعيش أطول من الشيفرة.** يجب أن تظل البيانات التي كتبتها شيفرة العام الماضي قابلة للتحميل بأصناف هذا العام.

## الحل

اختر كيانًا مالكًا بجدوله وهويته الخاصين. أضف عمود كائن كبير واحدًا إلى ذلك الجدول. عند الحفظ، يسلسل مخطِّط المالك الرسم التابع في ذلك العمود؛ وعند التحميل، يقرأ العمود ويعيد بناء الرسم.

فضّل صيغة نصية تتحكم فيها (عادةً JSON) على التسلسل الثنائي الأصلي للغة. النص مقروء عند التصحيح، وينجو من ترقيات اللغات والمكتبات، ويمكن استعلامه جزئيًا بقواعد البيانات التي تفهمه. وتربط الصيغ الثنائية الأصلية (تسلسل Java، و`BinaryFormatter` في .NET، و`pickle` في Python) البيانات المخزنة بتخطيطات الأصناف، وتنكسر حين تُعاد تسمية الأصناف، وفي حالات عديدة يكون فك تسلسلها من مصادر غير موثوقة خطرًا.

اكتب إصدار مخطط صريحًا في البيانات المتسلسلة، ورقِّ الإصدارات القديمة حين تقرؤها. فهذا يمنحك مسار ترحيل دون لمس مخطط قاعدة البيانات.

أبقِ أي شيء تشير إليه كائنات أخرى خارج الكائن الكبير. فإن أشارت لوحة فرعية إلى تعريف مقياس محفوظ تستخدمه لوحات أخرى أيضًا، خزّن معرّف المقياس داخل الكائن الكبير، لا نسخة من المقياس. وإلا حصلت على بيانات مكررة تنحرف عن التزامن، ولا يمكن أبدًا لكائن داخل الكائن الكبير أن يكون هدف مفتاح أجنبي.

المشاركون:

- **المالك** (`Dashboard`)، كيان مخزن في صف عادي بمفتاحه الخاص وأي أعمدة تحتاج الاستعلام بها.
- **الرسم المتسلسل** (الصفوف، واللوحات الفرعية، والإعدادات)، بيانات عادية بلا شيفرة استمرارية.
- **مخطِّط المالك**، يسلسل، ويفك التسلسل، ويتحقق، ويرقّي الإصدارات.

## البنية

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    D["Dashboard<br/>id, ownerId, title"]
    L["Layout v2"]
    R1["Row"]
    P1["ChartPanel"]
    P2["KpiPanel"]
    P3["TabGroup"]
    P4["TextPanel"]
    D --> L --> R1
    R1 --> P1
    R1 --> P2
    R1 --> P3 --> P4
  end
  subgraph Row["dashboards row"]
    C["id | owner_id | title | updated_at | layout (jsonb)"]
  end
  Mapper["DashboardMapper<br/>serialize, validate, upgrade"]
  Memory -- "JSON.stringify" --> Mapper
  Mapper -- "one column" --> Row
  Row -- "parse + upgrade" --> Mapper
```

تعيش حقائق المالك القابلة للاستعلام (المالك، والعنوان، ووقت التحديث) في أعمدة عادية، لأن التطبيق يسرد اللوحات ويصفّيها بها. وكل شيء تحت عقدة التخطيط قيمة JSON واحدة في عمود واحد. والمخطِّط المكان الوحيد الذي يعرف عن الإصدارات.

## مثال

التخطيط اتحاد مميَّز من أنواع اللوحات الفرعية. يتحقق المخطِّط من البنية عند التحميل ويرقّي تخطيطات الإصدار 1، التي خزّنت قائمة لوحات مسطحة، إلى الإصدار 2، الذي يجمع اللوحات في صفوف.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

type Panel =
  | { kind: "chart"; metricId: string; groupBy: string; windowDays: number }
  | { kind: "kpi"; metricId: string; warnAt: number; alertAt: number }
  | { kind: "text"; markdown: string }
  | { kind: "tabs"; tabs: { title: string; panels: Panel[] }[] };

interface LayoutV2 {
  version: 2;
  rows: { heightPx: number; panels: Panel[] }[];
}

interface LayoutV1 {
  version: 1;
  panels: Panel[]; // flat list, one panel per row
}

class Dashboard {
  constructor(
    readonly id: string,
    readonly ownerId: string,
    public title: string,
    public layout: LayoutV2,
    readonly updatedAt: Date,
  ) {}

  addRow(...panels: Panel[]): void {
    this.layout = { ...this.layout, rows: [...this.layout.rows, { heightPx: 320, panels }] };
  }

  // Referenced metrics live in their own table; the LOB only holds their IDs.
  metricIds(): Set<string> {
    const ids = new Set<string>();
    const visit = (p: Panel): void => {
      if (p.kind === "chart" || p.kind === "kpi") ids.add(p.metricId);
      if (p.kind === "tabs") p.tabs.forEach((t) => t.panels.forEach(visit));
    };
    this.layout.rows.forEach((r) => r.panels.forEach(visit));
    return ids;
  }
}

function isPanel(x: unknown): x is Panel {
  if (typeof x !== "object" || x === null || !("kind" in x)) return false;
  const p = x as Record<string, unknown>;
  switch (p.kind) {
    case "chart": return typeof p.metricId === "string" && typeof p.windowDays === "number";
    case "kpi": return typeof p.metricId === "string" && typeof p.alertAt === "number";
    case "text": return typeof p.markdown === "string";
    case "tabs": return Array.isArray(p.tabs) && p.tabs.every((t: { panels?: unknown }) => Array.isArray(t.panels) && t.panels.every(isPanel));
    default: return false;
  }
}

function upgrade(raw: unknown): LayoutV2 {
  const doc = raw as { version?: number; panels?: unknown[]; rows?: { heightPx: number; panels: unknown[] }[] };
  if (doc.version === 1 && Array.isArray(doc.panels) && doc.panels.every(isPanel)) {
    return { version: 2, rows: (doc as LayoutV1).panels.map((p) => ({ heightPx: 320, panels: [p] })) };
  }
  if (doc.version === 2 && Array.isArray(doc.rows) && doc.rows.every((r) => r.panels.every(isPanel))) {
    return doc as LayoutV2;
  }
  throw new Error(`Unreadable layout version ${String(doc.version)}`);
}

type DashboardRow = { id: string; owner_id: string; title: string; layout: unknown; updated_at: Date };

class DashboardMapper {
  constructor(private readonly db: Sql) {}

  async find(id: string): Promise<Dashboard | undefined> {
    const [row] = await this.db.query<DashboardRow>(
      "SELECT id, owner_id, title, layout, updated_at FROM dashboards WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    // The driver parses jsonb for us; we still validate and upgrade it.
    return new Dashboard(row.id, row.owner_id, row.title, upgrade(row.layout), row.updated_at);
  }

  async save(d: Dashboard): Promise<Date> {
    const rows = await this.db.query<{ updated_at: Date }>(
      `UPDATE dashboards
          SET title = $2, layout = $3::jsonb, updated_at = now()
        WHERE id = $1 AND updated_at = $4
        RETURNING updated_at`,
      [d.id, d.title, JSON.stringify(d.layout), d.updatedAt],
    );
    if (rows.length === 0) throw new Error(`Dashboard ${d.id} was modified elsewhere; reload and retry`);
    return rows[0].updated_at;
  }
}

// Usage: add an on-call row to an existing dashboard.
export async function addOnCallRow(db: Sql, dashboardId: string): Promise<void> {
  const mapper = new DashboardMapper(db);
  const dashboard = await mapper.find(dashboardId);
  if (!dashboard) throw new Error(`No dashboard ${dashboardId}`);

  dashboard.addRow(
    { kind: "kpi", metricId: "open-incidents", warnAt: 3, alertAt: 5 },
    { kind: "chart", metricId: "p95-latency", groupBy: "service", windowDays: 7 },
    { kind: "text", markdown: "Escalate via the **#oncall** channel." },
  );
  await mapper.save(dashboard);
}
```

إعادة كتابة العمود كله عند كل حفظ هي المغزى: لا يقارن المخطِّط الشجرة أبدًا. وتُرقّى تخطيطات الإصدار 1 في الذاكرة عند القراءة وتُكتب عائدة إصدارًا 2 في المرة التالية التي تُحفظ فيها اللوحة، فتترحل البيانات القديمة كسولًا. ويجعل فحص `updated_at` التعديلات المتزامنة تخفق بصوت عالٍ بدلًا من أن يكتب مستخدم بصمت فوق تخطيط آخر. ويُظهر `metricIds()` قاعدة الإشارة المتقاطعة الوحيدة عمليًا: المقاييس مشتركة، فلا يخزّن الكائن الكبير إلا معرّفاتها.

## متى تستخدمه

- حين تكون البنية مملوكة لكيان واحد وتُحمّل وتُحفظ معه دائمًا: تخطيطات اللوحات، وتعريفات النماذج، ورسوم سير العمل، وتفضيلات المستخدم، وأشجار قواعد التسعير.
- حين تكون البنية غير منتظمة أو متعددة الأشكال، وسيحتاج تخطيط جدول لكل عقدة إلى جداول متناثرة كثيرة.
- حين يتطور الشكل أسرع مما تريد تشغيل ترحيلات المخطط.
- حين تحتاج إلى لقطة غير قابلة للتغيير، مثل محتويات السلة وتفصيل السعر بالضبط عند الدفع، محفوظة للتدقيق ولا تُعدَّل أبدًا.
- حين توفّر قاعدة البيانات نوع JSON، فتستطيع إضافة فهارس أو قيود موجهة لاحقًا إن أصبح حقل مهمًا.

## متى لا تستخدمه

- حين تحتاج إلى الاستعلام، أو الربط، أو التجميع على حقول داخل البنية بانتظام. فاربط تلك الحقول بأعمدة ([القيمة المضمّنة](../القيمة-المضمّنة/)) أو جداول ([التخطيط التابع](../التخطيط-التابع/)).
- حين تحتاج كيانات أخرى إلى الإشارة إلى أجزاء من البنية. لا شيء يستطيع حمل مفتاح أجنبي إلى كتلة؛ فاستخدم [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/).
- حين تحتوي البنية بيانات مشتركة يجب أن تبقى متسقة، مثل أسماء العملاء أو أسعار المنتجات. فالنسخ داخل كائنات كبيرة كثيرة تنحرف.
- حين يعدّل عدة مستخدمين أجزاء مختلفة من البنية نفسها بالتزامن. فإعادة كتابة العمود كله تحوّل كل تعديل إلى تعارض محتمل.
- حين تلجأ إليه لتجنب تصميم مخطط لبيانات العمل الأساسية. فذلك الطريق يقود عادةً إلى المشكلات نفسها لـ[نموذج الكيان والسمة والقيمة](../نموذج-الكيان-والسمة-والقيمة/): تحديد أنواع ضعيف، ولا سلامة، وتقارير مؤلمة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| عمود واحد يحل محل جداول كثيرة؛ والمخطِّط بضعة أسطر. | لا يستطيع SQL العادي الرؤية داخله دون عوامل JSON خاصة بقاعدة البيانات. |
| تحميل رسم كامل وحفظه قراءة واحدة وكتابة واحدة. | لا مفاتيح أجنبية، ولا قيود فحص، وفحص أنواع قليل داخل الكائن الكبير. |
| تتلاءم البنى غير المنتظمة ومتعددة الأشكال طبيعيًا. | يعيد كل حفظ كتابة القيمة كلها، حتى لتغيير حقل واحد. |
| تغييرات الشكل تحتاج شيفرة، لا ترحيلات مخطط. | يجب ترقية البيانات المتسلسلة القديمة بالشيفرة إلى الأبد، أو ترحيلها جماعيًا. |
| سهل التقاطه لقطةً وترقيم إصداره مستندًا غير قابل للتغيير. | تبلى البيانات المشتركة المنسوخة في الكائن الكبير؛ وتضيع الهوية داخله. |

التوتر المحوري بين المرونة وضمانات قاعدة البيانات. ينقل الكائن الكبير المتسلسل البنية من المخطط إلى شيفرة التطبيق، ما يجعل التغيير رخيصًا والتحميل سريعًا، ويجعل قاعدة البيانات عمياء عن كل شيء داخل العمود. وذلك العمى مقبول للبيانات التي لا يقرؤها إلا التطبيق المالك. ويصبح كلفة جدية حين تحتاج التقارير، أو الخدمات الأخرى، أو قواعد السلامة إلى النظر داخله، فاختر الحد بعناية وأبقِ الحقائق القابلة للاستعلام في أعمدة حقيقية بجانب الكائن الكبير.

## ملاحظات التنفيذ

- **فضّل JSON أو صيغة موثقة أخرى** على تسلسل الكائنات الأصلي. تنكسر الصيغ الثنائية الأصلية للغة عند تغيير الأصناف وقد تكون خطرًا أمنيًا؛ وتحذّر OWASP من فك تسلسل البيانات غير الموثوقة.
- **رقّم إصدار كل مستند.** حقل `version` ودالة ترقية لكل إصدار يكلّفان قليلًا ويوفّران عليك التخمين لاحقًا. واقرن الترقيات الكسولة بإعادة كتابة جماعية عرضية حتى تختفي الإصدارات القديمة في النهاية، مثل [التوسيع والتقليص](../التوسيع-والتقليص/) للأعمدة إلى حد كبير.
- **تحقق عند القراءة.** عامل JSON المخزن مدخلات غير موثوقة؛ فيلتقط مدقق مخطط أو حارس نوع الصفوف التالفة أو المعدلة يدويًا مبكرًا.
- **رقِّ الحقول حين تظهر الاستعلامات.** إن بدأ حقل يظهر في عبارات `WHERE`، انسخه إلى عمود حقيقي (أو عمود مولَّد، في قواعد البيانات التي تدعمه) وفهرسه.
- **انتبه للحجم.** تخزّن قواعد البيانات القيم الكبيرة خارج السطر (تسمّي PostgreSQL هذا TOAST)، ما يجعل الكائنات الكبيرة جدًا أبطأ قراءةً وتحديثًا. أبقِ المستندات بالكيلوبايتات، لا الميغابايتات.
- **استخدم دعم JSON في قاعدة البيانات عن قصد.** قد تنقذ فهارس `jsonb` وعواملها استعلامًا عرضيًا، لكن إن اعتمدت عليها بكثافة، قد تناسب قاعدة بيانات مستندية أكثر؛ انظر [الاستمرارية متعددة اللغات](../الاستمرارية-متعددة-اللغات/).

## استخدامات معروفة

- تُستخدم أنواع `json` و`jsonb` في PostgreSQL، ونوع `JSON` في MySQL، ودوال JSON في SQLite على نطاق واسع لحمل رسوم كائنات متسلسلة داخل صفوف علائقية.
- تحفظ طريقتا `serialize` و`store` في Active Record لـRuby on Rails القواميس والكائنات في عمود نصي أو JSON واحد.
- يستطيع Entity Framework Core ربط الأنواع المملوكة بعمود JSON بـ`ToJson` منذ الإصدار 7.
- يدعم Hibernate 6 ربط الأنواع القابلة للتضمين وأنواع المجموعات بأعمدة JSON بـ`@JdbcTypeCode(SqlTypes.JSON)`.

## أنماط ذات صلة

- [القيمة المضمّنة](../القيمة-المضمّنة/): تسطّح قيمة صغيرة إلى أعمدة محددة الأنواع؛ استخدمها حين تحتاج إلى الاستعلام بالحقول.
- [التخطيط التابع](../التخطيط-التابع/): يربط الأبناء المملوكين بجدولهم الخاص، مبقيًا إياهم قابلين للاستعلام بكلفة شيفرة ربط أكثر.
- [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/): مطلوب لأي شيء يجب أن تشير إليه كيانات أخرى.
- [كائن القيمة](../كائن-القيمة/): أسهل معالجة للرسوم المتسلسلة حين تكون أجزاؤها قيمًا غير قابلة للتغيير.
- [نموذج الكيان والسمة والقيمة](../نموذج-الكيان-والسمة-والقيمة/): طريقة أخرى للهروب من مخطط ثابت، بمقايضات مختلفة وكثيرًا أسوأ.
- [الاستمرارية متعددة اللغات](../الاستمرارية-متعددة-اللغات/): حين تكون أغلب بياناتك بشكل المستندات، قد يكون مخزن المستندات موطنًا أفضل.
- [التوسيع والتقليص](../التوسيع-والتقليص/): انضباط ترحيل المخطط الذي تعكسه ترقيات الإصدار داخل الكائن الكبير.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): مخطِّط المالك يجري التسلسل.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مصدر النمط. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Serialized LOB»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serializedLOB.html>
- Martin Fowler، «EmbeddedDocument»، martinfowler.com bliki. عن معالجة مستندات JSON المارة عبر تطبيق. <https://martinfowler.com/bliki/EmbeddedDocument.html>
- توثيق PostgreSQL، «JSON Types». <https://www.postgresql.org/docs/current/datatype-json.html>
- توثيق PostgreSQL، «TOAST». <https://www.postgresql.org/docs/current/storage-toast.html>
- Ruby on Rails API، «ActiveRecord::AttributeMethods::Serialization::ClassMethods». <https://api.rubyonrails.org/classes/ActiveRecord/AttributeMethods/Serialization/ClassMethods.html>
- OWASP، «Deserialization Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش الفصل 4 صيغ الترميز وتطور المخطط.
- ويكيبيديا، «Serialization». <https://en.wikipedia.org/wiki/Serialization>
