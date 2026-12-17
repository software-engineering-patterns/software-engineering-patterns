---
title: خريطة الهوية
slug: خريطة-الهوية
category: enterprise-application
kind: pattern
summary: احتفظ بخريطة لكل جلسة من هوية قاعدة البيانات إلى الكائن المحمّل، حتى يُحمّل كل صف في كائن واحد بالضبط وتعيد كل عملية بحث ذلك الكائن نفسه.
aliases:
  - خريطة الهوية
  - Identity Map
tags:
  - persistence
  - object-relational-mapping
  - consistency
  - orm
related:
  - وحدة-العمل
  - مُخطِّط-البيانات
  - حقل-الهوية
  - التحميل-الكسول
  - المستودع
  - التخزين-المؤقت-الجانبي
  - السجل
---
# خريطة الهوية

## ملخص

تسجّل خريطة الهوية كل كائن يُحمّل من قاعدة البيانات خلال جلسة، مفهرسًا بنوعه ومفتاحه الأساسي. وقبل بناء كائن جديد من صف، تفحص شيفرة الوصول إلى البيانات الخريطة؛ فإن كان الكائن موجودًا، تعيد النسخة الموجودة. والنتيجة أنه داخل جلسة واحدة، يقابل صف قاعدة بيانات واحد كائنًا واحدًا بالضبط في الذاكرة، فتكون التغييرات المجراة عبر إشارة واحدة مرئية عبر كل إشارة أخرى.

## الغرض

ضمان ألا يُحمّل كل سجل في قاعدة البيانات إلا مرة واحدة لكل جلسة، حتى تطابق هوية الكائن في الذاكرة هوية الصف في قاعدة البيانات ولا تعمل أجزاء مختلفة من الشيفرة أبدًا على نسخ غير متسقة من البيانات نفسها.

## المشكلة

يفعل طلب اعتماد طلبية شيئين. تحمّل خدمة الائتمان العميل 17 لحجز إجمالي الطلبية من حد ائتمانه، وتحمّل خدمة الولاء، المستدعاة من الطلب نفسه، العميل 17 لإضافة نقاط. تستدعي كل خدمة `customerMapper.findById("17")` وتستعيد كائن `Customer` جديدًا خاصًا بها.

تخفض خدمة الائتمان `availableCreditCents` على نسختها. وترفع خدمة الولاء `loyaltyPoints` على نسختها. وتُحفظ النسختان كلتاهما في نهاية الطلب. وأي حفظ يعمل ثانيًا يكتب رؤيته القديمة للحقل الآخر، فيختفي بصمت إما حجز الائتمان أو نقاط الولاء. لم يُرمَ أي خطأ؛ ادّعى كائنان أنهما العميل نفسه واختلفا.

وهناك نسخة أهدأ من المشكلة نفسها. تغيّر خدمة الائتمان العميل، ثم تستدعي روتين تحقق يحمّل العميل مجددًا لفحص قاعدة. فيرى التحقق نسخة قاعدة البيانات، لا التغيير في الذاكرة، ويعتمد شيئًا كان ينبغي أن يرفضه. وهناك نسخة الكلفة: صفحة تسرد 50 طلبية، كلها لـ3 عملاء، تحمّل العملاء الثلاثة أنفسهم 50 مرة.

## السياق والقوى المؤثرة

- **هوية الكائن وهوية الصف تختلفان.** في الذاكرة، يكون الكائنان متطابقين فقط إن كانا الإشارة نفسها. وفي قاعدة البيانات، يكون الصفان متطابقين إن كان لهما [المفتاح الأساسي](https://en.wikipedia.org/wiki/Primary_key) نفسه. ويجب أن توفّق شيفرة الربط بين الاثنين.
- **الشيفرة معيارية.** تحمّل خدمات ومساعدات مختلفة البيانات باستقلال؛ وينبغي ألا تضطر لتمرير الكائنات فقط لتبقى متسقة.
- **تُجرى التغييرات في الذاكرة قبل حفظها.** مع [وحدة العمل](../وحدة-العمل/)، تُؤجَّل الكتابات، فتكون الحالة في الذاكرة هي الحقيقة حتى التثبيت.
- **القراءات المتكررة تهدر الوقت.** تحميل الصف نفسه مرات كثيرة في طلب واحد يكلّف رحلات.
- **البيانات القديمة خطر.** الخريطة التي تعيش طويلًا جدًا تقدّم كائنات بالية وتنمو بلا حد.
- **حدود التزامن مهمة.** تحتاج الكائنات المشتركة عبر الطلبات أو الخيوط إلى أقفال؛ ولا تحتاجها الكائنات المحددة بجلسة واحدة.

## الحل

امنح كل جلسة (عادةً طلب واحد، أو رسالة، أو أمر) خريطة هوية. وهي قاموس مفهرس بالنوع والمفتاح الأساسي، أو مجموعة قواميس، واحد لكل نوع. وتتبع كل شيفرة الوصول إلى البيانات قاعدتين:

1. **عند البحث بالمعرّف**، افحص الخريطة أولًا. فإن كان الكائن موجودًا، أعده دون استعلام.
2. **عند تحميل أي صف**، سواء بالمعرّف أو باستعلام أوسع، افحص الخريطة بحثًا عن مفتاح ذلك الصف. فإن وُجد كائن، أعد الكائن الموجود وتجاهل الصف المقروء حديثًا؛ وإلا ابنِ كائنًا جديدًا، وأضفه إلى الخريطة، وأعده.

القاعدة 2 هي التي ينساها الناس. يجب أن يذهب استعلام مثل «كل العملاء في الإقليم الغربي» إلى قاعدة البيانات، لأن الخريطة لا تستطيع معرفة أي الصفوف تطابق، لكن كل صف يعيده يُحل عبر الخريطة، فلا تنتهي أبدًا بكائنين لصف واحد.

المشاركون:

- **خريطة الهوية**: القاموس لكل جلسة.
- **المخطِّطات أو المستودعات**: شيفرة الوصول إلى البيانات التي تستشير الخريطة عند كل تحميل.
- **حقل الهوية**: المفتاح، عادةً المفتاح الأساسي المخزن على كل كائن (انظر [حقل الهوية](../حقل-الهوية/)).
- **الجلسة**: ما يملك الخريطة ويعرّف عمرها، كثيرًا الكائن نفسه الذي هو وحدة العمل.

من السهل خلط خريطة الهوية بذاكرة مؤقتة، والفرق مهم. توجد الذاكرة المؤقتة، مثل [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/)، للأداء، وتكون عادةً مشتركة عبر الطلبات، وتتحمل بعض القِدم. وتوجد خريطة الهوية للصحة، ونطاقها جلسة واحدة، ويجب ألا تعيد أبدًا كائنًا مختلفًا للصف نفسه. وهي توفّر بعض الاستعلامات فعلًا، لكن ذلك أثر جانبي. وتختلف أيضًا عن [السجل](../السجل/) أو مفردة عامة مفهرسة: فتلك على مستوى العملية، بينما تموت خريطة الهوية عمدًا مع جلستها.

## البنية

```mermaid
flowchart TD
    A[findById type, id] --> B{In identity map?}
    B -- yes --> C[Return existing object]
    B -- no --> D[SELECT row from database]
    D --> E{Row found?}
    E -- no --> F[Return null]
    E -- yes --> G[Build object from row]
    G --> H[Add to identity map]
    H --> I[Return new object]
    Q[Query by criteria] --> R[SELECT rows]
    R --> S{For each row: in map?}
    S -- yes --> C2[Use existing object]
    S -- no --> G
```

قد يتخطى البحث بالمعرّف قاعدة البيانات كليًا. والبحث بالمعايير يستعلم دائمًا، ثم يحل كل صف عبر الخريطة، فتُعاد استخدام الكائنات المحمّلة مسبقًا وتُحفظ تغييراتها في الذاكرة.

## مثال

خريطة هوية صغيرة محددة الأنواع مفهرسة بالصنف والمعرّف:

```typescript
type EntityClass<T> = abstract new (...args: never[]) => T;

export class IdentityMap {
  private readonly byType = new Map<EntityClass<unknown>, Map<string, unknown>>();

  get<T>(type: EntityClass<T>, id: string): T | undefined {
    return this.byType.get(type)?.get(id) as T | undefined;
  }

  add<T>(type: EntityClass<T>, id: string, entity: T): void {
    let objects = this.byType.get(type);
    if (!objects) {
      objects = new Map();
      this.byType.set(type, objects);
    }
    if (objects.has(id)) throw new Error(`${type.name} ${id} is already mapped`);
    objects.set(id, entity);
  }

  remove<T>(type: EntityClass<T>, id: string): void {
    this.byType.get(type)?.delete(id);
  }

  clear(): void {
    this.byType.clear();
  }
}
```

يستشير مخطِّط العملاء الخريطة في كل مسار تحميل:

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(
    readonly id: string,
    public name: string,
    public availableCreditCents: number,
    public loyaltyPoints: number,
  ) {}

  reserveCredit(amountCents: number): void {
    if (amountCents > this.availableCreditCents) throw new Error("Credit limit exceeded");
    this.availableCreditCents -= amountCents;
  }

  addPoints(points: number): void {
    this.loyaltyPoints += points;
  }
}

interface CustomerRow {
  id: string;
  name: string;
  available_credit_cents: number;
  loyalty_points: number;
}

const COLUMNS = "id, name, available_credit_cents, loyalty_points";

export class CustomerMapper {
  constructor(private readonly db: Database, private readonly identityMap: IdentityMap) {}

  async findById(id: string): Promise<Customer | null> {
    const known = this.identityMap.get(Customer, id);
    if (known) return known; // no query at all

    const [row] = await this.db.query<CustomerRow>(`SELECT ${COLUMNS} FROM customers WHERE id = $1`, [id]);
    return row ? this.resolve(row) : null;
  }

  async findByRegion(region: string): Promise<Customer[]> {
    // Criteria queries always hit the database; each row is resolved through the map.
    const rows = await this.db.query<CustomerRow>(
      `SELECT ${COLUMNS} FROM customers WHERE region = $1 ORDER BY name`,
      [region],
    );
    return rows.map((row) => this.resolve(row));
  }

  private resolve(row: CustomerRow): Customer {
    const known = this.identityMap.get(Customer, row.id);
    if (known) return known; // keep in-memory changes; ignore the fresh row
    const customer = new Customer(row.id, row.name, row.available_credit_cents, row.loyalty_points);
    this.identityMap.add(Customer, row.id, customer);
    return customer;
  }
}
```

يحصل كل طلب على خريطة جديدة، فترى الخدمتان كائن `Customer` نفسه:

```typescript
async function approveOrder(db: Database, customerId: string, orderTotalCents: number) {
  const identityMap = new IdentityMap(); // one per request
  const customers = new CustomerMapper(db, identityMap);

  const forCredit = await customers.findById(customerId);
  const forLoyalty = await customers.findById(customerId);
  if (!forCredit || !forLoyalty) throw new Error("Unknown customer");

  console.assert(forCredit === forLoyalty); // same object, not just equal data

  forCredit.reserveCredit(orderTotalCents);
  forLoyalty.addPoints(Math.floor(orderTotalCents / 100));
  // Both changes live on one object; a unit of work saves it once.
}
```

دون الخريطة، سيكون `forCredit` و`forLoyalty` كائنين، وحفظ كليهما سيفقد أحد التغييرين.

## متى تستخدمه

- حين تستخدم [مُخطِّط البيانات](../مُخطِّط-البيانات/) أو طبقة استمرارية مكتوبة يدويًا، ويمكن تحميل الصفوف نفسها من عدة أماكن خلال عملية واحدة.
- حين تؤجل الكتابات بـ[وحدة العمل](../وحدة-العمل/)، فيكون الكائن في الذاكرة النسخة المرجعية حتى التثبيت.
- حين تحتوي رسوم الكائنات إشارات مشتركة (طلبيات كثيرة تشير إلى عميل واحد) وتريدها مشتركة في الذاكرة أيضًا.
- حين يقارن منطق النطاق الكيانات بالإشارة، أو يعتمد على أن تكون التغييرات مرئية لكل حامل إشارة.
- حين تريد تجنب التحميلات الزائدة للصف نفسه داخل طلب واحد.

## متى لا تستخدمه

- ذاكرةً مؤقتة للأداء عبر الطلبات. فاستخدم ذاكرة مؤقتة حقيقية بانتهاء صلاحية وإبطال؛ وليس لخريطة الهوية أيٌّ منهما.
- في العمليات طويلة التشغيل أو المهام الدفعية التي تبث ملايين الصفوف. فالخريطة تنمو بلا حد؛ امسحها دوريًا أو أطفئ التتبع.
- لاستعلامات القراءة فقط التي تبني نماذج عرض أو تقارير. فتتبع كل كائن يكلّف ذاكرة ووقتًا بلا فائدة؛ وتقدّم أغلب مخطِّطات الكائنات العلائقية وضع «بلا تتبع» لهذا.
- لـ[كائن القيمة](../كائن-القيمة/) غير القابلة للتغيير، التي ليست لها هوية للحفاظ عليها.
- مع شيفرة [السجل النشط](../السجل-النشط/) التي تعامل عمدًا كل تحميل لقطةً مستقلة وتحل التعارضات بـ[القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كائن واحد لكل صف لكل جلسة، فلا نسخ متعارضة في الذاكرة | يجب أن يمر كل مسار تحميل عبر الخريطة؛ وتجاوز واحد يكسر الضمان |
| التغييرات في الذاكرة مرئية في كل مكان في الجلسة | قد تقدّم بيانات قديمة إن عاشت الجلسة طويلًا جدًا |
| توفّر الاستعلامات المتكررة للبحث بالمعرّف | ما زالت استعلامات المعايير تضرب قاعدة البيانات، ما يفاجئ الناس |
| تجعل تحميل رسوم الكائنات الدورية والمشتركة ممكنًا | تنمو الذاكرة مع كل كائن يُحمّل في الجلسة |
| تدعم وحدة العمل في تتبع التغييرات وحفظها | تُتجاهل تغييرات قاعدة البيانات التي يجريها آخرون خلال الجلسة |

التوتر المحوري بين الاتساق داخل الجلسة والحداثة من خارجها. تفضّل خريطة الهوية عمدًا نسختها: ما إن يُحمّل صف، تُتجاهل البيانات الحديثة لذلك الصف حتى لا تُكتب فوق التغييرات في الذاكرة. وداخل جلسة قصيرة هذا صحيح تمامًا. وعلى مدى جلسة طويلة يعني أنك تتصرف بناءً على بيانات غيّرتها قاعدة البيانات منذ ذلك الحين. أبقِ الجلسات قصيرة، واستخدم خريطة واحدة لكل طلب أو أمر، واعتمد على القفل المتفائل عند التثبيت لالتقاط الحالات التي غيّر فيها أحد آخر الصف في الأثناء.

## ملاحظات التنفيذ

- **حدّد النطاق لكل جلسة.** أنشئ الخريطة مع وحدة العمل، وتخلص منها في النهاية. ولا تجعلها عامة أبدًا أو تشاركها بين طلبات متزامنة.
- **فهرس بالنوع والمعرّف.** مع الوراثة، فهرس بالنوع الجذر حتى يُحل تحميل `Customer` و`PremiumCustomer` بالمعرّف نفسه إلى كائن واحد.
- **حل كل مسار تحميل.** يجب أن تمر الباحثات بالمعرّف، واستعلامات المعايير، والارتباطات المحمّلة عبر [التحميل الكسول](../التحميل-الكسول/) كلها عبر الخريطة.
- **قرّر ما يعنيه صف حديث.** إعادة الكائن الموجود هي القاعدة. وتقدّم بعض مخطِّطات الكائنات العلائقية «تحديثًا» صريحًا للكتابة فوقه بحالة قاعدة البيانات؛ فاستخدمه عن قصد.
- **استخدم مفاتيح صريحة.** يجب أن يكون المعرّف معروفًا قبل إضافة الكائن؛ ويتناول [حقل الهوية](../حقل-الهوية/) اختيار المفتاح ومتى يُسند.
- **نادرًا ما تُحتاج الإشارات الضعيفة.** تُجمع الخريطة لكل طلب مع الطلب. ولا تحتاج `WeakRef` إلا الجلسات طويلة العمر، وتلك من الأفضل عادةً تقسيمها إلى جلسات أقصر.

## استخدامات معروفة

- يضمن سياق الاستمرارية في Hibernate (الذاكرة المؤقتة من المستوى الأول لـ`Session` أو `EntityManager`) نسخة واحدة لكل صف لكل جلسة.
- يتتبع `DbContext` في Entity Framework Core الكيانات حتى يعيد استعلام متتبع النسخة نفسها للمفتاح نفسه؛ ويطفئ `AsNoTracking` هذا.
- يحتفظ `Session` في SQLAlchemy بخريطة هوية، موثقة بذلك الاسم.
- لـMikroORM لـTypeScript خريطة هوية لكل سياق طلب.
- يحتفظ Doctrine ORM بخريطة هوية داخل وحدة عمله.

## أنماط ذات صلة

- [وحدة العمل](../وحدة-العمل/): تتتبع ما يُكتب؛ وتضمن خريطة الهوية أن هناك كائنًا واحدًا فقط للكتابة لكل صف. ويعيشان عادةً في الجلسة نفسها.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): شيفرة الوصول إلى البيانات التي تستشير الخريطة.
- [حقل الهوية](../حقل-الهوية/): يوفّر المفتاح الذي تُفهرس به الخريطة.
- [التحميل الكسول](../التحميل-الكسول/): يجب أن تمر الارتباطات المحمّلة عند الطلب أيضًا عبر الخريطة، وإلا أنشأت تكرارات.
- [المستودع](../المستودع/): ترث المستودعات المبنية على المخطِّطات ضمان الخريطة.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): ذاكرة مؤقتة مشتركة للأداء، لا ضمان هوية لكل جلسة.
- [السجل](../السجل/): بحث على مستوى العملية، على النقيض من الخريطة المحددة بالجلسة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يعرّف الفصل 11 خريطة الهوية. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Identity Map»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/identityMap.html>
- توثيق SQLAlchemy، «Session Basics»، بما في ذلك ما تفعله خريطة الهوية وما لا تفعله. <https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft، «Tracking vs. No-Tracking Queries»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/querying/tracking>
- توثيق MikroORM، «Identity Map». <https://mikro-orm.io/docs/identity-map>
- توثيق Doctrine ORM، «Doctrine Internals explained». <https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- Hibernate ORM User Guide. <https://docs.hibernate.org/orm/current/userguide/html_single/>
- ويكيبيديا، «Identity map pattern». <https://en.wikipedia.org/wiki/Identity_map_pattern>
