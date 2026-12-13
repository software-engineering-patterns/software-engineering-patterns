---
title: التجهيزة الجديدة
slug: التجهيزة-الجديدة
category: testing
kind: pattern
summary: أعطِ كل اختبار تجهيزته الخاصة المبنية حديثًا، المستخدمة مرة والمرمية، حتى لا يستطيع أي اختبار رؤية الحالة التي تركها اختبار آخر أو إزعاجها.
aliases:
  - التجهيزة الجديدة
  - السياق الجديد
  - التجهيزة الخاصة
  - Fresh Fixture
  - Fresh Context
  - Private Fixture
tags:
  - test-fixtures
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - التجهيزة-المشتركة
  - الاختبار-رباعي-المراحل
  - الترتيب-والتنفيذ-والتأكيد
  - الكائن-الأم
  - باني-بيانات-الاختبار
  - الكائن-المزيّف
  - الاختبار-المحكم-الإغلاق
  - الاختبار-المتقلب
---
# التجهيزة الجديدة

## ملخص

مع التجهيزة الجديدة، يبني كل اختبار الكائنات، والبيانات، والبيئة التي يحتاجها من الصفر، ويعمل، ويتخلص منها. لا شيء ينجو من اختبار إلى التالي، فتستطيع الاختبارات العمل بأي ترتيب، منفردة أو بالتوازي، وتتصرف بالطريقة نفسها. وهي استراتيجية التجهيزات الافتراضية لسبب وجيه: تقايض قليلًا من وقت الإعداد بقدر كبير من القابلية للتنبؤ.

## أسماء أخرى

السياق الجديد (Fresh Context)، والتجهيزة الخاصة (Private Fixture). يستخدم Gerard Meszaros هذه الأسماء في *xUnit Test Patterns*، حيث التجهيزة الجديدة إحدى استراتيجيتي التجهيزات الأساسيتين؛ والأخرى [التجهيزة المشتركة](../التجهيزة-المشتركة/).

## الغرض

جعل كل اختبار مستقلًا عن كل اختبار آخر، وعن تشغيلاته السابقة نفسها، ببناء [تجهيزة اختبار](https://en.wikipedia.org/wiki/Test_fixture) جديدة كليًا لاستخدامه الحصري.

## المشكلة

يختبر فريق خدمة حجز مواعيد لسلسلة عيادات. لتوفير الجهد، تتشارك الاختبارات الأولى كائن تقويم واحدًا أُنشئ في أعلى الملف. يعمل اختبار «يحجز موعد 9:00» أولًا وينجح. ويتوقع اختبار «يسرد المواعيد الشاغرة ليوم الاثنين» ثمانية مواعيد وينجح أيضًا، لكن فقط لأنه يصادف أن يعمل ثانيًا ولأن مؤلفه حسب حجز 9:00 حين كتبه. وبعد أشهر يضيف أحدهم اختبارًا يلغي حجزًا، فيتغير ترتيب المشغّل، ويبدأ «يسرد المواعيد الشاغرة» في الفشل أيام الثلاثاء في التكامل المستمر لكن ليس أبدًا على حاسوب أحد.

يفهرس Meszaros هذه العائلة من الإخفاقات تحت رائحة الاختبار المضطرب. تفشل الاختبارات المتفاعلة حين يغيّر اختبار آخر الحالة المشتركة. وينجح الاختبار الوحيد في المجموعة الكاملة لكنه يفشل حين يُشغّل منفردًا، لأنه اعتمد سرًا على إعداد أجراه اختبار آخر. وينجح الاختبار غير القابل للتكرار في التشغيل الأول ويفشل في الثاني، لأن التشغيل الأول ترك بيانات في قاعدة بيانات. كلٌّ منها يضيّع ساعات، وكلٌّ منها يآكل الثقة في المجموعة حتى يبدأ الناس إعادة تشغيل الإخفاقات بدلًا من قراءتها، وهكذا تبدأ ثقافة [الاختبار المتقلب](../الاختبار-المتقلب/).

السبب الجذري في كل حالة واحد: حالة تعيش أطول من اختبار واحد.

## السياق والقوى المؤثرة

- **يجعل العزل الإخفاقات ذات معنى.** إن لم يستطع الاختبار الفشل إلا بسبب كوده والنظام قيد الاختبار، فالاختبار الأحمر يعني شيئًا دائمًا.
- **يكلف الإعداد وقتًا.** بناء تجهيزة لكل اختبار يكرر العمل، ولقواعد البيانات أو الأنظمة الخارجية قد يكون ذلك بطيئًا.
- **ينبغي أن تكون الاختبارات مقروءة منفردة.** ينبغي أن يفهم القارئ حالة بداية الاختبار دون التمرير عبر اختبارات أخرى أو تذكر ما عمل سابقًا.
- **يحتاج التوازي الاستقلالية.** تنفذ المشغّلات الحديثة الاختبارات بالتزامن؛ والحالة المشتركة القابلة للتغيير تجعل ذلك غير آمن.
- **تبقى بعض التجهيزات من تلقاء نفسها.** أي شيء يُكتب في قاعدة بيانات، أو نظام ملفات، أو طابور ينجو من الاختبار ما لم يزله أحد.
- **يتسلل التكرار.** بناء كل شيء لكل اختبار قد يقود إلى إعداد منسوخ ملصوق، وهو كلفة صيانة بحد ذاتها.

## الحل

صمم كل اختبار بحيث تُنشأ التجهيزة التي يستخدمها أثناء تشغيل ذلك الاختبار ولا يُعاد استخدامها أبدًا، لا من اختبارات لاحقة ولا من تشغيلات لاحقة. ابنها في مرحلة الإعداد من [الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/)، واستخدمها في مرحلتي التمرين والتحقق، ودع الهدم يزيلها.

يميّز Meszaros متغيرين حسب كيفية موت التجهيزة:

- **التجهيزة الجديدة العابرة.** تعيش التجهيزة في الذاكرة فقط: كائنات عادية، و[الكائن المزيّف](../الكائن-المزيّف/)، ومخازن في الذاكرة. وحين ينتهي الاختبار، تُسقط المراجع ويكون جمع القمامة هو الهدم. هذه الحالة الرخيصة الشائعة.
- **التجهيزة الجديدة الدائمة.** تشمل التجهيزة شيئًا يعيش أطول من مراجع العملية، عادةً صفوفًا في قاعدة بيانات أو ملفات على القرص. ولا يزال المقصود أن يستخدمها الاختبار مرة واحدة، لكن يجب هدمها صراحة (حذف الصفوف، أو التراجع عن معاملة، أو إسقاط مخطط) أو جعلها فريدة حتى لا تصطدم بها التشغيلات اللاحقة.

ويمكن إجراء الإعداد نفسه بثلاثة أساليب:

- **الإعداد المضمّن**: يبني الاختبار كل شيء في متنه. الأكثر صراحة، والأكثر تكرارًا.
- **الإعداد المفوَّض**: يستدعي الاختبار دوال مساعدة، مثل [الكائن الأم](../الكائن-الأم/) أو [باني بيانات الاختبار](../باني-بيانات-الاختبار/)، بأسماء كاشفة للنية.
- **الإعداد الضمني**: يبني خطاف `beforeEach` التجهيزة لكل اختبار في مجموعة. تكرار أقل، لكن حالة البداية بعيدة عن النظر.

## البنية

```mermaid
sequenceDiagram
    participant R as Test runner
    participant H as beforeEach / afterEach
    participant T1 as Test A
    participant T2 as Test B
    R->>H: setup
    H-->>T1: new fixture #1
    R->>T1: run
    R->>H: teardown fixture #1
    R->>H: setup
    H-->>T2: new fixture #2
    R->>T2: run
    R->>H: teardown fixture #2
```

يتلقى كل اختبار نسخة تجهيزته الخاصة. وتكون التجهيزة رقم 1 قد زالت قبل أن يبدأ الاختبار B، فلا يستطيع أي شيء فعله الاختبار A التأثير في الاختبار B. ومع تجهيزة دائمة، تؤدي خطوة الهدم عملًا حقيقيًا؛ ومع عابرة، يمكن أن تكون فارغة.

## مثال

تحجز الخدمة قيد الاختبار المواعيد في خانات وترفض الحجز المزدوج. ومستودعها واجهة حتى تستطيع اختبارات الوحدات استخدام مزيف في الذاكرة وتستطيع اختبارات التكامل استخدام PostgreSQL.

```typescript
export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  startsAt: Date;
}

export interface AppointmentStore {
  insert(appointment: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

export class SlotTakenError extends Error {}

export class BookingService {
  constructor(private readonly store: AppointmentStore, private readonly newId: () => string) {}

  async book(clinicId: string, patientId: string, startsAt: Date): Promise<Appointment> {
    if (await this.store.findByClinicAndStart(clinicId, startsAt)) {
      throw new SlotTakenError(`${clinicId} is already booked at ${startsAt.toISOString()}`);
    }
    const appointment = { id: this.newId(), clinicId, patientId, startsAt };
    await this.store.insert(appointment);
    return appointment;
  }
}

export class InMemoryAppointmentStore implements AppointmentStore {
  private readonly rows: Appointment[] = [];
  async insert(a: Appointment) { this.rows.push({ ...a }); }
  async findByClinicAndStart(clinicId: string, startsAt: Date) {
    return this.rows.find((r) => r.clinicId === clinicId && r.startsAt.getTime() === startsAt.getTime());
  }
  async listForDay(clinicId: string, day: string) {
    return this.rows.filter((r) => r.clinicId === clinicId && r.startsAt.toISOString().startsWith(day));
  }
}
```

تجهيزة جديدة عابرة. يبني `beforeEach` مخزنًا جديدًا، وتسلسل معرّفات جديدًا، وخدمة جديدة لكل اختبار. ثم يرتب كل اختبار أي حالة إضافية يحتاجها، في متنه الخاص.

```typescript
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

describe("BookingService", () => {
  let store: InMemoryAppointmentStore;
  let service: BookingService;

  beforeEach(() => {
    store = new InMemoryAppointmentStore();
    let next = 0;
    service = new BookingService(store, () => `apt_${++next}`);
  });

  const monday9am = new Date("2026-06-01T09:00:00Z");

  test("books a free slot", async () => {
    const appointment = await service.book("clinic_north", "pat_1", monday9am);

    assert.equal(appointment.id, "apt_1");
    assert.equal((await store.listForDay("clinic_north", "2026-06-01")).length, 1);
  });

  test("refuses to double-book a slot", async () => {
    await service.book("clinic_north", "pat_1", monday9am);

    await assert.rejects(service.book("clinic_north", "pat_2", monday9am), SlotTakenError);
  });

  test("an empty day has no appointments", async () => {
    // Passes in any order, because this test never sees the bookings above.
    assert.deepEqual(await store.listForDay("clinic_north", "2026-06-01"), []);
  });
});
```

تجهيزة جديدة دائمة للمخزن المدعوم بـPostgreSQL. يحصل كل اختبار على مخططه الخاص، المُنشأ والمُرحّل قبل الاختبار والمُسقط بعده، فتستطيع الاختبارات العمل بالتوازي مقابل خادم قاعدة بيانات واحد ولا يترك تشغيل منهار شيئًا يتعثر به تشغيل لاحق.

```typescript
import { randomUUID } from "node:crypto";

interface Sql {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  release(): Promise<void>;
}

declare function connect(options: { searchPath: string }): Promise<Sql>;
declare function migrate(sql: Sql): Promise<void>;
declare class PostgresAppointmentStore implements AppointmentStore {
  constructor(sql: Sql);
  insert(a: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

async function withFreshSchema<T>(run: (store: AppointmentStore) => Promise<T>): Promise<T> {
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = await connect({ searchPath: "public" });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const sql = await connect({ searchPath: schema });
  try {
    await migrate(sql);
    return await run(new PostgresAppointmentStore(sql));
  } finally {
    await sql.release();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.release();
  }
}

test("postgres store: refuses to double-book a slot", () =>
  withFreshSchema(async (store) => {
    const service = new BookingService(store, randomUUID);
    const slot = new Date("2026-06-01T09:00:00Z");
    await service.book("clinic_north", "pat_1", slot);
    await assert.rejects(service.book("clinic_north", "pat_2", slot), SlotTakenError);
  }));
```

إنشاء مخطط وتشغيل الترحيلات لكل اختبار أبطأ خيار. والبدائل الأرخص، بترتيب تصاعدي تقريبي للسرعة، هي اقتطاع الجداول في الهدم، وتغليف كل اختبار في [معاملة قاعدة بيانات](https://en.wikipedia.org/wiki/Database_transaction) يُتراجع عنها، وإعطاء كل اختبار مفاتيح فريدة (معرّف عيادة جديد لكل اختبار) حتى لا تصطدم صفوفه بصفوف أي أحد آخر حتى دون تنظيف.

## متى تستخدمه

- افتراضيًا، لاختبارات الوحدات. بناء الكائنات في الذاكرة سريع بما يكفي حتى نادرًا ما تستحق مشاركتها المخاطرة.
- كلما عدّلت الاختبارات التجهيزة: الحجز، والإلغاء، وتحديث الأرصدة، واستهلاك الرسائل.
- حين تعمل الاختبارات بالتوازي أو بترتيب عشوائي، وهو ما تفعله المشغّلات الحديثة افتراضيًا على نحو متزايد.
- حين لُدغت من اختبارات متفاعلة، أو وحيدة، أو غير قابلة للتكرار وتحتاج استعادة الثقة في المجموعة.
- حين ينبغي أن يوثّق الاختبار شروطه المسبقة حتى يستطيع القارئ فهمه منفردًا.
- لاختبارات التكامل مقابل قاعدة بيانات، باستخدام المتغير الدائم مع التراجع عن المعاملات أو المفاتيح الفريدة.

## متى لا تستخدمه

- التجهيزة مكلفة حقًا وللقراءة فقط، مثل مجموعة بيانات مرجعية كبيرة، أو خادم تطبيق مُقلع، أو نموذج مترجم. [التجهيزة المشتركة](../التجهيزة-المشتركة/)، ومثاليًا غير قابلة للتغيير، المقايضة الأفضل.
- تهيمن كلفة الإعداد على المجموعة بشدة حتى يتوقف المطورون عن تشغيل الاختبارات. قِس أولًا، ثم شارك الجزء المكلف غير القابل للتغيير فقط.
- الاختبار سيناريو متعمد من الطرف إلى الطرف تبني خطواته على بعضها. اجعله اختبارًا واحدًا بعدة خطوات بدلًا من عدة اختبارات يعتمد بعضها على بعض سرًا.
- لا يمكن إعادة إنشاء البيئة بثمن رخيص إطلاقًا، مثل حساب تجريبي لطرف ثالث. اعزل بمفاتيح فريدة داخلها بدلًا من إعادة إنشائها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الاختبارات مستقلة: لا يهم الترتيب، والتوازي، وإعادات التشغيل | يعمل الإعداد مرة لكل اختبار، وهو بطيء للتجهيزات الثقيلة |
| تشير الإخفاقات إلى الاختبار والنظام قيد الاختبار، لا إلى جار أبدًا | تحتاج التجهيزات الدائمة هدمًا موثوقًا أو مفاتيح فريدة |
| يوثّق كل اختبار حالة بدايته الخاصة | قد ينمو كود الإعداد المتكرر ما لم يُستخرج إلى مساعدات |
| يشجع تجهيزات صغيرة دنيا | قد يخفي الإعداد الضمني في `beforeEach` ما يعتمد عليه الاختبار |
| يجعل تشغيل أي اختبار منفرد آمنًا | قد ترهق قواعد البيانات أو الحاويات لكل اختبار موارد CI |

التوتر المحوري بين العزل والسرعة. تشتري التجهيزة الجديدة اليقين بأن نتيجة الاختبار تعتمد على الاختبار وحده، وتدفع بوقت الإعداد. وللتجهيزات في الذاكرة تلك الكلفة ضئيلة والاختيار سهل. وللتجهيزات الدائمة، قلّل الكلفة قبل أن تتخلى عن العزل: تراجع عن المعاملات بدلًا من إعادة إنشاء المخططات، واستخدم مفاتيح فريدة بدلًا من التنظيف، وشارك فقط الأجزاء غير القابلة للتغيير المكلفة (خادم قاعدة بيانات، أو حاوية) مع إبقاء البيانات داخلها جديدة. ويعطيك ذلك الهجين معظم سرعة التجهيزة المشتركة مع معظم أمان التجهيزة الجديدة.

## ملاحظات التنفيذ

- **ابنِ في الإعداد، لا عند تحميل الوحدة.** `const store = new Store()` في أعلى ملف اختبار تجهيزة مشتركة متنكرة. أعلن بـ`let` وأسند في `beforeEach`.
- **أبقِ التجهيزات دنيا.** ابنِ فقط ما يحتاجه الاختبار. يسمّي Meszaros هذا التجهيزة الدنيا؛ والتجهيزة متعددة الأغراض التي تتشارك كل الاختبارات إعدادها صعبة القراءة وهشة.
- **فضّل الإعداد المفوَّض على كتل `beforeEach` الكبيرة.** `const order = anOrder().withItems(2).build()` داخل الاختبار جديدة ومقروءة.
- **تحكّم في عدم الحتمية.** قد تظل التجهيزة الجديدة بساعة حقيقية أو معرّفات عشوائية غير قابلة للتكرار. احقن ساعة ثابتة ومولّد معرّفات حتميًا.
- **اجعل الهدم متينًا.** استخدم `finally` أو `afterEach` حتى ينظف التأكيد الفاشل مع ذلك. وفضّل الهدم الذي يتحمل الإعداد الجزئي.
- **راقب المتغيرات العامة المخفية.** المفردات، والذواكر المؤقتة على مستوى الوحدة، ومتغيرات البيئة، والمؤقتات المحاكاة حالة مشتركة أيضًا؛ أعد ضبطها لكل اختبار.

## استخدامات معروفة

- تشغّل أطر xUnit دالة `setUp` قبل كل دالة اختبار بالتصميم: تنشئ JUnit نسخة صنف اختبار جديدة لكل دالة اختبار افتراضيًا، ما يعطي الحقول قيمة جديدة في كل مرة.
- توفر Jest وVitest وMocha ومشغّل الاختبارات المدمج في Node خطافي `beforeEach` و`afterEach` للإعداد والهدم لكل اختبار.
- نطاق تجهيزات pytest الافتراضي الدالة، ما ينشئ تجهيزة جديدة لكل دالة اختبار.
- يغلّف `TestCase` في Django كل اختبار في معاملة ويتراجع عنها، وهي تجهيزة جديدة دائمة على مستوى قاعدة البيانات.
- تتيح Testcontainers للمجموعات بدء قواعد بيانات ووسطاء مؤقتين، كثيرًا لكل صنف اختبار، ببيانات جديدة لكل اختبار.

## أنماط ذات صلة

- [التجهيزة المشتركة](../التجهيزة-المشتركة/): الاستراتيجية المعاكسة، تعيد استخدام تجهيزة واحدة عبر الاختبارات للسرعة.
- [الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/): الإعداد، والتمرين، والتحقق، والهدم؛ وتعيش التجهيزة الجديدة كليًا داخل تشغيل واحد لهذه المراحل.
- [الترتيب والتنفيذ والتأكيد](../الترتيب-والتنفيذ-والتأكيد/): خطوة الترتيب حيث تُبنى التجهيزة الجديدة.
- [الكائن الأم](../الكائن-الأم/): مساعد إعداد مفوَّض يوزع كائنات تجهيزة جاهزة.
- [باني بيانات الاختبار](../باني-بيانات-الاختبار/): يبني كائنات تجهيزة جديدة مع تفصيل التفاصيل ذات الصلة فقط.
- [الكائن المزيّف](../الكائن-المزيّف/): يجعل التجهيزات الجديدة رخيصة باستبدال البنية التحتية البطيئة بتنفيذات في الذاكرة.
- [الاختبار المحكم الإغلاق](../الاختبار-المحكم-الإغلاق/): يوسّع العزل من الاختبارات الأخرى إلى العالم الخارجي.
- [الاختبار المتقلب](../الاختبار-المتقلب/): النمط المضاد الذي كثيرًا ما تنتجه الحالة المشتركة المتبقية.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros، «Fresh Fixture»، xunitpatterns.com. <http://xunitpatterns.com/Fresh%20Fixture.html>
- Gerard Meszaros، «Erratic Test»، xunitpatterns.com. <http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler، «Eradicating Non-Determinism in Tests»، martinfowler.com، 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Kent Beck، *Test-Driven Development: By Example*، Addison-Wesley، 2002. <https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- توثيق pytest، «How to use fixtures». <https://docs.pytest.org/en/stable/how-to/fixtures.html>
- توثيق Jest، «Setup and Teardown». <https://jestjs.io/docs/setup-teardown>
- JUnit 5 User Guide. <https://junit.org/junit5/docs/current/user-guide/>
- ويكيبيديا، «Test fixture». <https://en.wikipedia.org/wiki/Test_fixture>
