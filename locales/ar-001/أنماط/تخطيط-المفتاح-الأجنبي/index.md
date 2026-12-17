---
title: تخطيط المفتاح الأجنبي
slug: تخطيط-المفتاح-الأجنبي
category: enterprise-application
kind: pattern
summary: اربط إشارة الكائن بعمود مفتاح أجنبي في الجدول المشير، واربط المجموعة بالمفاتيح الأجنبية التي تشير عائدة إلى مالكها.
aliases:
  - تخطيط المفتاح الأجنبي
  - ارتباط المفتاح الأجنبي
  - Foreign Key Mapping
  - Foreign Key Association
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - تخطيط-جدول-الارتباط
  - التخطيط-التابع
  - حقل-الهوية
  - خريطة-الهوية
  - التحميل-الكسول
  - مُخطِّط-البيانات
  - وحدة-العمل
  - مشكلة-استعلامات-n+1
---
# تخطيط المفتاح الأجنبي

## ملخص

يحوّل تخطيط المفتاح الأجنبي إشارة بين كائنين إلى [مفتاح أجنبي](https://en.wikipedia.org/wiki/Foreign_key) بين جدوليهما. تصبح الإشارة أحادية القيمة عمودًا في الصف المشير يحمل مفتاح الصف الآخر؛ وتُخزن المجموعة بالعكس، مفاتيحَ أجنبية في الصفوف الفرعية تشير عائدة إلى المالك. ويترجم المخطِّط بين الإشارات في الذاكرة وقيم المفاتيح في الاتجاهين.

## أسماء أخرى

ارتباط المفتاح الأجنبي. وتصفه أغلب أدوات ربط الكائنات العلائقي (ORM) عبر توصيفاتها لا باسم: «متعدد لواحد» و«واحد لمتعدد» في Hibernate وJava Persistence API، و«belongs_to» و«has_many» في Rails، والعلاقات «المطلوبة» أو «الاختيارية» في Entity Framework Core.

## الغرض

الحفاظ على الروابط بين الكائنات حين تخزنها في قاعدة بيانات علائقية، باستخدام آلية قاعدة البيانات نفسها للروابط، حتى تستطيع إعادة بناء رسم الكائنات عند التحميل وإبقاء السلامة المرجعية مفروضة من قاعدة البيانات.

## المشكلة

تشير الكائنات بعضها إلى بعض مباشرة. في تطبيق مكتب دعم، يحمل كائن `Agent` إشارة إلى `Team` الذي ينتمي إليه، ويحمل `Team` قائمة بوكلائه. وتلك الإشارات عناوين ذاكرة. لا تعني شيئًا ما إن تخرج العملية، ولا يستطيع جدول علائقي تخزينها.

تربط الجداول الصفوف بطريقة مختلفة: بتخزين مفتاح صف آخر قيمةً عادية. ويظهر [عدم التوافق بين الكائنات والنموذج العلائقي](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) بحدة هنا. تستطيع الكائنات حمل مجموعة إشارات في حقل واحد، بينما يحمل العمود العلائقي قيمة واحدة، فلا يستطيع فريق الاحتفاظ بـ«قائمة معرّفات وكلاء» في خلية واحدة دون التخلي عن [الصيغة العادية الأولى](https://en.wikipedia.org/wiki/First_normal_form). يجب قلب رابط واحد لمتعدد: يحمل جانب المتعدد المفتاح، ويجد جانب الواحد أبناءه باستعلام.

فتحتاج إلى ترجمة منضبطة. عند الحفظ، حوّل كل إشارة إلى مفتاح. وعند التحميل، حوّل كل مفتاح عائدًا إلى إشارة، دون إنشاء نسخة ثانية من كائن موجود مسبقًا في الذاكرة. وحين يغيّر أحد مجموعة (ينقل وكيلًا من الفوترة إلى التصعيد)، اعرف أي الصفوف تحدّث.

## السياق والقوى المؤثرة

- **تتنقل الكائنات في الاتجاهين؛ وتخزن الجداول اتجاهًا واحدًا.** يسرد الفريق وكلاءه ويعرف الوكيل فريقه، لكن قاعدة البيانات تسجّل الرابط مرة واحدة، في `agents.team_id`.
- **يجب أن تنجو الهوية من الذهاب والإياب.** يجب أن يشير وكيلان في الفريق نفسه إلى كائن `Team` نفسه بعد التحميل. وإلا اختفت التعديلات على إحدى النسختين بصمت.
- **المجموعات تتغير في مكانها.** تضيف الشيفرة العناصر إلى القوائم وتزيلها منها؛ وتحتاج قاعدة البيانات إلى إدراجات، أو تحديثات، أو حذوفات لصفوف محددة.
- **التحميل المتلهف جدًا مكلف.** اتباع كل مفتاح أجنبي عند التحميل قد يسحب نصف قاعدة البيانات إلى الذاكرة. واتباعها كسولًا قد ينتج استعلامًا لكل صف.
- **قاعدة البيانات تستطيع حمايتك.** يرفض قيد المفتاح الأجنبي الإشارات اليتيمة. والربط على قيود حقيقية يُبقي البيانات السيئة خارجًا حتى حين تكون في شيفرة التطبيق أخطاء.
- **ترتيب الكتابة مهم.** يجب أن يوجد الصف قبل أن يشير إليه صف آخر، ولا يمكن حذف أب بينما ما زال أبناء يشيرون إليه.

## الحل

امنح كل كائن مربوط [حقل الهوية](../حقل-الهوية/) حتى يكون له مفتاح تستطيع الصفوف الأخرى تخزينه. ثم اربط كل ارتباط حسب اتجاهه:

- **إشارة أحادية القيمة.** أضف عمود مفتاح أجنبي إلى جدول الكائن المشير. عند الحفظ، اكتب مفتاح الكائن المشار إليه (أو فارغًا). وعند التحميل، اقرأ المفتاح واطلب من المخطِّط الآخر الكائن، فاحصًا [خريطة الهوية](../خريطة-الهوية/) أولًا حتى تعيد استخدام كائن محمّل مسبقًا.
- **مجموعة (واحد لمتعدد).** ضع مفتاحًا أجنبيًا في الجدول الفرعي يشير إلى المالك. عند التحميل، استعلم الجدول الفرعي بمفتاح المالك. وعند الحفظ، قارن المجموعة بما تحمله قاعدة البيانات وحدّث الأبناء الذين انضموا أو غادروا.

هناك ثلاث طرق شائعة لحفظ مجموعة متغيرة. تستطيع حذف كل صف فرعي وإعادة إدراجه، وهذا آمن فقط حين ينتمي الأبناء حصرًا إلى المالك (انظر [التخطيط التابع](../التخطيط-التابع/)). وتستطيع جعل الابن الجانب الوحيد الذي يُحفظ: يعكس المفتاح الأجنبي للابن إشارته العائدة، وتكون قائمة المالك عرضًا للقراءة فقط. أو تستطيع مقارنة المجموعة بالمفاتيح المخزنة وإصدار تحديثات موجهة. وتعمل المقارنة للأبناء الذين لهم حياة خاصة، مثل الوكلاء، الذين يجب ألا يُحذفوا أبدًا لمجرد أنهم غادروا فريقًا.

المشاركون:

- **الكائن المشير** (`Agent`)، يحمل إشارة في الذاكرة وعمود مفتاح أجنبي في جدوله.
- **الكائن المشار إليه** (`Team`)، يوفّر حقل هويته المفتاح.
- **المخطِّطات**، واحد لكل صنف، تحوّل المفاتيح إلى إشارات وعودة.
- **خريطة الهوية**، تضمن كائنًا واحدًا في الذاكرة لكل صف.

## البنية

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    T["Team<br/>id, name<br/>members: Agent[]"]
    A["Agent<br/>id, name<br/>team: Team or null"]
  end
  subgraph Database["Database"]
    TT["teams<br/>id PK<br/>name"]
    AT["agents<br/>id PK<br/>name<br/>team_id FK"]
  end
  A -- "team" --> T
  T -- "members" --> A
  AT -- "team_id references teams.id" --> TT
  M["Mappers + Identity Map"] -. "key to reference" .-> Memory
  M -. "reference to key" .-> Database
```

في الذاكرة، الارتباط قابل للتنقل في الاتجاهين. وفي قاعدة البيانات يعيش في مكان واحد: العمود `team_id` على `agents`. تقرأ المخطِّطات ذلك العمود لملء حقل `team` للوكيل وقائمة `members` للفريق كليهما، وتكتبه عائدًا حين يتغير أيٌّ من الجانبين. وتجلس خريطة الهوية بينهما حتى يشير كل وكيل في الفوترة إلى نسخة `Team` نفسها.

## مثال

يستخدم المثال واجهة SQL صغيرة بشكل عملاء PostgreSQL الشائعة في Node.js. يتشارك المخطِّطان خريطة هوية، ويقارن `TeamMapper.saveMembership` المجموعة بدلًا من حذف الوكلاء.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Team {
  readonly members: Agent[] = [];
  constructor(readonly id: number, public name: string) {}
}

class Agent {
  constructor(readonly id: number, public name: string, public team: Team | null) {}
}

type TeamRow = { id: number; name: string };
type AgentRow = { id: number; name: string; team_id: number | null };

class IdentityMap {
  readonly teams = new Map<number, Team>();
  readonly agents = new Map<number, Agent>();
}

class TeamMapper {
  constructor(private readonly db: Sql, private readonly map: IdentityMap) {}

  async find(id: number): Promise<Team> {
    const cached = this.map.teams.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<TeamRow>("SELECT id, name FROM teams WHERE id = $1", [id]);
    if (!row) throw new Error(`Team ${id} not found`);
    const team = new Team(row.id, row.name);
    this.map.teams.set(id, team); // register before loading members to stop cycles

    const rows = await this.db.query<AgentRow>(
      "SELECT id, name, team_id FROM agents WHERE team_id = $1 ORDER BY name",
      [id],
    );
    for (const r of rows) {
      const agent = this.map.agents.get(r.id) ?? new Agent(r.id, r.name, team);
      this.map.agents.set(r.id, agent);
      team.members.push(agent);
    }
    return team;
  }

  // Diff the in-memory collection against the stored foreign keys.
  async saveMembership(team: Team, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ id: number }>("SELECT id FROM agents WHERE team_id = $1", [team.id]);
    const before = new Set(stored.map((r) => r.id));
    const after = new Set(team.members.map((a) => a.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      // The team_id guard stops us from undoing a move another team already saved.
      await db.query("UPDATE agents SET team_id = NULL WHERE id = ANY($1) AND team_id = $2", [removed, team.id]);
    }
    if (added.length > 0) {
      await db.query("UPDATE agents SET team_id = $1 WHERE id = ANY($2)", [team.id, added]);
    }
  }
}

class AgentMapper {
  constructor(
    private readonly db: Sql,
    private readonly map: IdentityMap,
    private readonly teams: TeamMapper,
  ) {}

  async find(id: number): Promise<Agent> {
    const cached = this.map.agents.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<AgentRow>("SELECT id, name, team_id FROM agents WHERE id = $1", [id]);
    if (!row) throw new Error(`Agent ${id} not found`);
    // Single-valued reference: key to object, through the identity map.
    const team = row.team_id === null ? null : await this.teams.find(row.team_id);
    return this.map.agents.get(id) ?? this.register(new Agent(row.id, row.name, team));
  }

  async insert(name: string, team: Team | null): Promise<Agent> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO agents (name, team_id) VALUES ($1, $2) RETURNING id",
      [name, team?.id ?? null], // object to key
    );
    const agent = this.register(new Agent(row.id, name, team));
    team?.members.push(agent);
    return agent;
  }

  private register(agent: Agent): Agent {
    this.map.agents.set(agent.id, agent);
    return agent;
  }
}

function moveAgent(agent: Agent, to: Team): void {
  const from = agent.team;
  if (from) from.members.splice(from.members.indexOf(agent), 1);
  to.members.push(agent);
  agent.team = to; // keep both sides of the association consistent
}

// Usage: reassign an agent and persist both collections in one transaction.
export async function reassign(db: Sql, agentId: number, toTeamId: number): Promise<void> {
  const map = new IdentityMap();
  const teams = new TeamMapper(db, map);
  const agents = new AgentMapper(db, map, teams);

  const agent = await agents.find(agentId);
  const from = agent.team;
  const to = await teams.find(toTeamId);
  moveAgent(agent, to);

  await db.transaction(async (tx) => {
    await teams.saveMembership(to, tx);
    if (from) await teams.saveMembership(from, tx);
  });
}
```

لاحظ ثلاث تفاصيل. يسجّل `find` الفريق في خريطة الهوية قبل أن يحمّل الأعضاء، ما يمنع دورة (يحمّل الفريق الوكيل، ويحمّل الوكيل الفريق) من التكرار إلى الأبد. ويحدّث `moveAgent` جانبي الارتباط، لأن لا شيء في الذاكرة يفعل ذلك لك. والحارس `AND team_id = $2` يجعل ترتيب الحفظ غير مهم: إن حفظ التصعيد أولًا وادّعى الوكيل، لا يجد «إزالة» الفوترة اللاحقة صفًا مطابقًا ويترك الوكيل وشأنه.

المخطط المطابق قصير: `agents.team_id integer NULL REFERENCES teams(id)` مع فهرس على `team_id`. ولا تفهرس قواعد بيانات كثيرة أعمدة المفاتيح الأجنبية تلقائيًا، ودون الفهرس يمسح كل `find` على فريق جدول الوكلاء كله.

## متى تستخدمه

- حين يكون لصنفين علاقة واحد لواحد أو متعدد لواحد، مثل طلب وعميله، أو شحنة ومستودعها.
- حين يكون لأب مجموعة واحد لمتعدد من الأبناء الذين هم كائنات مستقلة بذاتها، مثل فريق ووكلائه.
- حين تريد أن تفرض قاعدة البيانات [السلامة المرجعية](https://en.wikipedia.org/wiki/Referential_integrity) على الرابط بقيد.
- حين تكتب [مُخطِّط البيانات](../مُخطِّط-البيانات/) أو تهيئه وتحتاج إلى الطريقة الافتراضية لحفظ الإشارات.
- حين يجب أن تستطيع الاستعلامات في أدوات التقارير ربط الجداول مباشرة بـSQL عادي.

## متى لا تستخدمه

- حين تكون العلاقة متعدد لمتعدد، مثل الموظفين والمهارات. لا يستطيع عمود مفتاح أجنبي واحد حمل عدة قيم؛ فاستخدم [تخطيط جدول الارتباط](../تخطيط-جدول-الارتباط/).
- حين يكون الأبناء مملوكين تمامًا لأب واحد، لا يُشاركون أبدًا، ولا يُستعلمون وحدهم أبدًا. فيتيح [التخطيط التابع](../التخطيط-التابع/) لمخطِّط المالك حفظهم جملة، دون مقارنة.
- حين يكون «الكائن» المشار إليه قيمة حقًا بلا هوية، مثل مبلغ مالي أو عنوان. فاستخدم [القيمة المضمّنة](../القيمة-المضمّنة/) وخزّن حقوله في صف المالك.
- حين تعيش البيانات المشار إليها في خدمة أو قاعدة بيانات أخرى. لا يستطيع المفتاح الأجنبي عبور ذلك الحد؛ فخزّن المعرّف البعيد قيمةً عادية واقبل أن لا شيء يفرضه.
- حين لا يُحمّل رسم فرعي كامل ويُحفظ إلا كتلةً واحدة ولا يُستعلم أبدًا. فقد يكون [الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/) أبسط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستخدم الربط الأصلي لقاعدة البيانات، فتعمل القيود، والتتاليات، والربطات كلها. | تُخزن المجموعات معكوسة، فحفظ قائمة يعني مقارنة الصفوف الفرعية أو إعادة كتابتها. |
| يبقى المخطط مطبّعًا ومقروءًا بأي أداة SQL. | يطلق تحميل رسم بسذاجة [مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/). |
| عمود واحد لكل إشارة رخيص التخزين والفهرسة. | تحتاج روابط متعدد لمتعدد إلى نمط مختلف. |
| يعمل مع كل قاعدة بيانات علائقية وكل مخطِّط كائنات علائقي. | يجب أن يحترم ترتيب الإدراج والحذف القيود، ما يعقّد التجميع. |
| التنقل ثنائي الاتجاه في الذاكرة لا يكلّف شيئًا إضافيًا في التخزين. | يجب إبقاء الجانبين في الذاكرة متسقين يدويًا. |

التوتر المحوري بين كيف تحمل الكائنات المجموعات وكيف تحمل الجداول الروابط. يحتضن تخطيط المفتاح الأجنبي رؤية الجدول، ما يشتري لك السلامة، والصيغة العادية، والوصول بـSQL عادي، وفي المقابل يجب أن تترجم شيفرة الربط تعديلات المجموعات إلى تحديثات صفوف وتقرر كم من الرسم تحمّل. وتعيش أغلب الأخطاء في تلك الترجمة، خاصة في مسار حفظ المجموعات وفي سلاسل التحميل الكسول العرضية.

## ملاحظات التنفيذ

- **اختر جانبًا مالكًا.** في الارتباطات ثنائية الاتجاه، قرّر أي جانب تُكتب حالته. تسمّي Java Persistence API هذا «الجانب المالك» وتتجاهل الجانب الآخر (`mappedBy`) عند الحفظ. والكتابة من الجانبين تدعو إلى تحديثات متعارضة.
- **جمّع التحميلات لتجنب N+1.** حين تحمّل 200 طلب، اجمع معرّفات عملائها واجلب العملاء في استعلام `WHERE id = ANY($1)` واحد، أو اربط. وادمج مع [التحميل الكسول](../التحميل-الكسول/) للإشارات التي نادرًا ما تتبعها.
- **رتّب الكتابات حسب التبعية.** أدرج الآباء قبل الأبناء واحذف الأبناء قبل الآباء. تستطيع [وحدة العمل](../وحدة-العمل/) فرز تغييراتها المعلقة، أو تستطيع إعلان القيود `DEFERRABLE INITIALLY DEFERRED` في قواعد البيانات التي تدعمها.
- **اختر قاعدة الحذف عن قصد.** `ON DELETE CASCADE` صحيح للأبناء المملوكين، و`SET NULL` يناسب الروابط الاختيارية مثل فريق الوكيل، و`RESTRICT` يحمي السجلات التي يجب ألا تصبح يتيمة أبدًا.
- **فهرس كل عمود مفتاح أجنبي** تستعلم به. تحتاجه أيضًا فحوص القيود عند حذف الآباء.
- **اختبر حالة النقل.** تظهر أصعب الأخطاء حين يغادر كائن مجموعة وينضم إلى أخرى في المعاملة نفسها. اختبر ترتيبي الحفظ كليهما.

## استخدامات معروفة

- يربط Hibernate ومزوّدو Java Persistence API الآخرون ارتباطات `@ManyToOne` و`@OneToMany` بأعمدة مفاتيح أجنبية، مع `@JoinColumn` لتسمية العمود.
- يطبّق Active Record في Ruby on Rails `belongs_to` و`has_many` بعمود `<name>_id` على الجدول الفرعي.
- ينمذج Entity Framework Core علاقات واحد لمتعدد وواحد لواحد بخصائص مفاتيح أجنبية ويستطيع توليد القيود في الترحيلات.
- ينشئ حقل `ForeignKey` في Django عمود `<name>_id`، وقيدًا، وفهرسًا، ويكشف المجموعة العكسية عبر مدير مرتبط.

## أنماط ذات صلة

- [تخطيط جدول الارتباط](../تخطيط-جدول-الارتباط/): البديل لروابط متعدد لمتعدد، باستخدام جدول ربط منفصل.
- [التخطيط التابع](../التخطيط-التابع/): تخصيص يحفظ فيه مخطِّط المالك الأبناء المملوكين حصرًا، ما يبسّط تحديثات المجموعات.
- [حقل الهوية](../حقل-الهوية/): يوفّر المفتاح الذي يخزّنه المفتاح الأجنبي.
- [خريطة الهوية](../خريطة-الهوية/): تضمن أن اتباع مفتاح أجنبي يعيد الكائن الموجود مسبقًا في الذاكرة.
- [التحميل الكسول](../التحميل-الكسول/): يؤجل اتباع مفتاح أجنبي حتى تلمس الشيفرة الإشارة.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): الطبقة التي تطبّق هذا التخطيط عادةً.
- [وحدة العمل](../وحدة-العمل/): ترتّب الإدراجات والحذوفات حتى تُستوفى القيود.
- [مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/): فخ الأداء الكلاسيكي عند اتباع المفاتيح الأجنبية صفًا صفًا.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مصدر النمط، في فصل الأنماط البنيوية للربط بين الكائنات والنموذج العلائقي. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Foreign Key Mapping»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/foreignKeyMapping.html>
- Bill Karwin، *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2010. يدافع فصل «Keyless Entry» عن إعلان قيود المفاتيح الأجنبية. <https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler، «Mapping Objects to Relational Databases: O/R Mapping In Detail»، Agile Data. <http://www.agiledata.org/essays/mappingObjects.html>
- توثيق PostgreSQL، «Constraints» (المفاتيح الأجنبية والإجراءات المرجعية). <https://www.postgresql.org/docs/current/ddl-constraints.html>
- Microsoft، «Introduction to relationships»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/relationships>
- Ruby on Rails Guides، «Active Record Associations». <https://guides.rubyonrails.org/association_basics.html>
- Hibernate ORM User Guide، «Associations». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- ويكيبيديا، «Foreign key». <https://en.wikipedia.org/wiki/Foreign_key>
