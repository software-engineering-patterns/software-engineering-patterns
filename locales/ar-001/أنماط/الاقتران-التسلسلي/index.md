---
title: الاقتران التسلسلي
slug: الاقتران-التسلسلي
category: anti-patterns
kind: anti-pattern
summary: صنف لا يعمل إلا إن استدعى المستدعون طرقه بترتيب واحد محدد، ولا شيء في واجهته يخبرهم ما ذلك الترتيب.
aliases:
  - الاقتران التسلسلي
  - الاقتران الزمني
  - Sequential Coupling
  - Temporal Coupling
tags:
  - api-design
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - حالة-النوع
  - الباني
  - طريقة-القالب
  - اكتساب-المورد-هو-التهيئة
  - آلة-الحالات-المحدودة
  - الحقل-المؤقت
  - التصميم-بالعقد
  - الواجهة-الانسيابية
---
# الاقتران التسلسلي

## ملخص

الاقتران التسلسلي كائن يجب استدعاء طرقه بترتيب ثابت (`init()` قبل `load()`، و`open()` قبل `write()`، و`close()` قبل `submit()`) بينما تتيح لك واجهته استدعاء أيٍّ منها في أي وقت. ويعيش الترتيب في التوثيق، أو في رؤوس المؤلفين الأصليين، أو في استثناء يُطلق وقت التشغيل. ويجب على كل مستدعٍ إعادة اكتشاف البروتوكول، ولا يستطيع المترجم المساعدة، لأن كل تسلسل مشروع من وجهة نظر نظام الأنواع.

## أسماء أخرى

الاقتران الزمني (Temporal Coupling)، الاسم الذي يستخدمه Andrew Hunt وDavid Thomas في *The Pragmatic Programmer* وMark Seemann، الذي يسميه رائحة تصميم في تصميم API (واجهة برمجة التطبيقات). وكن حذرًا: في الأنظمة الموزعة، يعني «الاقتران الزمني» أكثر أن خدمتين يجب أن تكونا متاحتين في اللحظة نفسها لينجح طلب. وتلك مشكلة مختلفة بعلاجات مختلفة ([المراسلة](../المراسلة/) غير المتزامنة، والطوابير). وهذه الصفحة عن ترتيب الاستدعاء داخل كائن أو وحدة واحدة.

## الأعراض

- **طرق مسماة `init`، أو `setup`، أو `begin`، أو `start`، أو `open`، أو `prepare`، أو `configure`.** يشير تعريف Wikipedia إلى هذه البادئات علامةً كلاسيكية. وطريقة `initialize()` عامة تعني دائمًا تقريبًا أن الباني لم ينهِ المهمة.
- **أخطاء وقت تشغيل عن الحالة.** «الاتصال غير مفتوح»، و«غير مهيأ»، و«استدعِ prepare() أولًا»، و«الباني مستهلك أصلًا». الكائن يعرف الترتيب؛ لكنه لا يستطيع التعبير عنه بالأنواع.
- **حقول قابلة لـnull تضبطها طريقة وتقرؤها أخرى.** حقل قيمته `undefined` حتى تعمل `connect()`، محروس بـ`if (!this.socket) throw`، هو رائحة [الحقل المؤقت](../الحقل-المؤقت/) وآلية الاقتران التسلسلي.
- **سوء سلوك صامت بدلًا من الأخطاء.** التنويعة الأسوأ لا ترمي: استدعاء `flush()` قبل `open()` لا يفعل شيئًا، وتضيع البيانات. وتشبيه Wikipedia سيارة لا تصطدم حين تضغط الوقود دون تشغيل المحرك؛ ببساطة لا تتحرك.
- **تسلسلات استدعاء منسوخة ملصوقة.** لدى كل مستدعٍ الأسطر الخمسة نفسها بالترتيب نفسه، لأنه الترتيب الوحيد الذي يعمل. وتلك الأسطر هي البروتوكول، مكتوبًا مرة لكل مستدعٍ.
- **اختبارات تهيئ الكائنات خطوة خطوة** وتنكسر حين يعيد أحدهم ترتيب التهيئة.

## الأسباب

- **البناء على مرحلتين.** أطر العمل والأنماط الأقدم التي تتطلب بانيًا بلا معاملات تليه دوال كتابة أو طريقة `init` تدفع عمل البناء الحقيقي إلى استدعاء منفصل.
- **تهيئة غير متزامنة.** لا يمكن أن تكون البناة في TypeScript `async`، فينمّي الصنف الذي يحتاج اتصالًا شبكيًا `await client.connect()` يجب أن يتذكره المستدعون.
- **تغليف بروتوكول ذي حالة مباشرة.** لمقابض الملفات، ومعاملات قواعد البيانات، وأجهزة الدفع الطرفية، وطوابير الطابعات دورات حياة حقيقية. وكشف كل خطوة بروتوكول طريقةً عامة يعكس بروتوكول السلك بدلًا من تصميم واجهة برمجية.
- **نمو تدريجي.** يبدأ صنف بطريقة واحدة. وتحتاج طريقة ثانية بعض التحضير، فتُضاف `prepare()` «حاليًا». ثم `finish()` للتنظيف.
- **التحسين من أجل المرونة.** يكشف المؤلفون كل خطوة حتى يستطيع المستدعون المتقدمون تشبيكها، ويدفع كل مستدعٍ عادي الثمن.

## العواقب

- **تنتقل الأخطاء من وقت الترجمة إلى وقت التشغيل.** الترتيب شرط مسبق (بمصطلحات [التصميم بالعقد](../التصميم-بالعقد/)) لا يفحصه أي نوع. ويظهر سوء الاستخدام في الإنتاج، أحيانًا فقدانًا للبيانات بدلًا من استثناء.
- **المستدعون مقترنون بآلة الحالات الداخلية للكائن.** تغيير البروتوكول (إضافة خطوة `authenticate()` مطلوبة، مثلًا) يكسر بصمت كل مستدعٍ لا يعرف عنها.
- **تسرب الموارد.** إن كان يجب أن يتبع `close()` `open()`، فأي مستدعٍ يرمي بينهما يسرّب اتصالًا، أو مقبض ملف، أو قفلًا، ما لم يكتب كل مستدعٍ `try`/`finally` نفسها.
- **قابلية الاكتشاف تعاني.** يعرض الإكمال التلقائي كل الطرق في كل الأوقات، فلا طريقة لمطور جديد لتعلم الترتيب من الكود نفسه.
- **مخاطر التزامن.** مستدعيان يتشاركان كائنًا واحدًا قد يشبّكان الخطوات، فتلتقي `begin()` لأحدهما بـ`commit()` للآخر.

## مثال

تولّد خدمة مستودع ملصقات شحن عبر واجهة شركة نقل. تتطلب شركة النقل فتح دفعة، وإضافة شحنات، وإغلاق الدفعة (وهو ما يقفل التسعير)، ثم إرسالها. ويعكس صنف العميل تلك الخطوات.

```typescript
interface Shipment { orderId: string; weightGrams: number; postalCode: string }
interface CarrierHttp {
  post<T>(path: string, body: unknown): Promise<T>;
}

export class LabelBatchClient {
  private accountId?: string;
  private batchId?: string;
  private closed = false;

  constructor(private readonly http: CarrierHttp) {}

  configure(accountId: string): void {
    this.accountId = accountId;
  }

  async open(): Promise<void> {
    if (!this.accountId) throw new Error("configure() must be called before open()");
    const res = await this.http.post<{ batchId: string }>("/batches", { accountId: this.accountId });
    this.batchId = res.batchId;
  }

  async add(shipment: Shipment): Promise<void> {
    if (!this.batchId) throw new Error("Batch not open");
    if (this.closed) throw new Error("Batch already closed");
    await this.http.post(`/batches/${this.batchId}/shipments`, shipment);
  }

  async close(): Promise<void> {
    if (!this.batchId) throw new Error("Batch not open");
    await this.http.post(`/batches/${this.batchId}/close`, {});
    this.closed = true;
  }

  async submit(): Promise<string[]> {
    // Forgot to check "closed"; the carrier rejects it with an opaque 409.
    const res = await this.http.post<{ labelUrls: string[] }>(`/batches/${this.batchId}/submit`, {});
    return res.labelUrls;
  }
}

// Every caller must know the dance.
async function printNightlyLabels(http: CarrierHttp, shipments: Shipment[]): Promise<string[]> {
  const client = new LabelBatchClient(http);
  client.configure("ACME-WEST");
  await client.open();
  for (const s of shipments) await client.add(s); // if this throws, the batch stays open on the carrier side
  await client.close();
  return client.submit();
}
```

للصنف خمس طرق عامة وطريقة صحيحة واحدة بالضبط لاستدعائها. `submit()` قبل `close()` تعيد HTTP 409 مربكًا من شركة النقل. واستثناء في حلقة `for` يترك دفعة مفتوحة على جانب شركة النقل، تُحسب ضد حد يومي. ومستدعٍ ثانٍ يعيد استخدام العميل نفسه بعد `submit()` يحصل على «الدفعة مغلقة أصلًا» من `add()`. ولا شيء في التواقيع يلمّح إلى أي من هذا.

## الحل بعد إعادة الهيكلة

هناك ثلاثة علاجات متكاملة. اختر أخفها الذي يزيل عبء الترتيب عن المستدعين.

**1. أجرِ التهيئة المطلوبة في البناء.** تذهب القيم المطلوبة في معاملات الباني، وتذهب التهيئة غير المتزامنة في مصنع ساكن، فيكون الكائن الموجود قابلًا للاستخدام أصلًا. وهذا يزيل `configure()` و`open()` من البروتوكول.

**2. رمّز الحالات المتبقية في الأنواع.** تعيد كل خطوة كائنًا جديدًا لا يكشف إلا العمليات الصالحة في الحالة التالية. وهذه تقنية [حالة النوع](../حالة-النوع/)، المرتبطة بـ[الباني](../الباني/) المرحلي. للدفعة المفتوحة `add()` و`close()`؛ وللدفعة المغلقة `submit()` فقط. ولم تعد الترتيبات الخاطئة تُترجم.

**3. امتلك التسلسل نيابةً عن المستدعي.** حين يريد معظم المستدعين التسلسل الكامل نفسه، قدّم دالة واحدة تشغّله، بتنظيف مضمون. وهذه فكرة «التنفيذ حول» وراء [طريقة القالب](../طريقة-القالب/) و[اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/): يقدم المستدعي الجزء المتغير، وتقدم الواجهة البرمجية الترتيب.

```typescript
interface Shipment { orderId: string; weightGrams: number; postalCode: string }
interface CarrierHttp { post<T>(path: string, body: unknown): Promise<T> }

export class OpenBatch {
  private constructor(private readonly http: CarrierHttp, readonly batchId: string) {}

  static async open(http: CarrierHttp, accountId: string): Promise<OpenBatch> {
    const res = await http.post<{ batchId: string }>("/batches", { accountId });
    return new OpenBatch(http, res.batchId);
  }

  async add(shipment: Shipment): Promise<void> {
    await this.http.post(`/batches/${this.batchId}/shipments`, shipment);
  }

  async close(): Promise<ClosedBatch> {
    await this.http.post(`/batches/${this.batchId}/close`, {});
    return new ClosedBatch(this.http, this.batchId);
  }

  async abandon(): Promise<void> {
    await this.http.post(`/batches/${this.batchId}/cancel`, {});
  }
}

export class ClosedBatch {
  constructor(private readonly http: CarrierHttp, readonly batchId: string) {}

  async submit(): Promise<string[]> {
    const res = await this.http.post<{ labelUrls: string[] }>(`/batches/${this.batchId}/submit`, {});
    return res.labelUrls;
  }
}

// The common case: one call, ordering and cleanup handled inside.
export async function createLabels(
  http: CarrierHttp,
  accountId: string,
  shipments: readonly Shipment[],
): Promise<string[]> {
  const batch = await OpenBatch.open(http, accountId);
  try {
    for (const s of shipments) await batch.add(s);
  } catch (err) {
    await batch.abandon();
    throw err;
  }
  const closed = await batch.close();
  return closed.submit();
}

// Usage
declare const http: CarrierHttp;
const urls = await createLabels(http, "ACME-WEST", [
  { orderId: "ord-881", weightGrams: 1_200, postalCode: "94107" },
  { orderId: "ord-882", weightGrams: 450, postalCode: "10001" },
]);
console.log(`Printed ${urls.length} labels`);

// Advanced callers still get control, but the types enforce the order:
// (await OpenBatch.open(http, "ACME-WEST")).submit();  // compile error: no 'submit' on OpenBatch
```

ما زالت آلة الحالات موجودة، لأن لبروتوكول شركة النقل واحدة، لكنها الآن مرئية في الأنواع: `OpenBatch` و`ClosedBatch` هما الحالتان، والطرق هي الانتقالات. ولا حقول قابلة لـnull ولا فحوص «غير مفتوح»، لأن `OpenBatch` غير مفتوح لا يمكن بناؤه. ومعظم المستدعين لا يرون الحالات إطلاقًا؛ يستدعون `createLabels`.

على TypeScript 5.2 أو أحدث مع توفر مكتبة `esnext.disposable`، تستطيع أيضًا تنفيذ `Symbol.asyncDispose` على `OpenBatch` وترك المستدعين يكتبون `await using batch = await OpenBatch.open(...)`، فيعمل التنظيف تلقائيًا عند الخروج من النطاق. وهذا الشكل على مستوى اللغة من RAII (اكتساب المورد هو التهيئة).

## متى تستخدمه

بعض متطلبات الترتيب مقبولة بل متوقعة:

- **بروتوكولات دورة حياة معروفة.** `open`/`read`/`close` على الملفات و`begin`/`commit`/`rollback` على معاملات قواعد البيانات مألوفة إلى حد أن غلافًا رقيقًا يكشفها لا بأس به، خصوصًا حين يوجد أيضًا مساعد أعلى مستوى.
- **لبنات منخفضة المستوى خلف واجهة أكثر أمانًا.** يستطيع مشغّل كشف خطوات خام إن كانت نقطة الدخول العامة للمكتبة تملك التسلسل.
- **خطافات دورة حياة أطر العمل.** مكونات UI (واجهة المستخدم) باستدعاءات `mount` و`unmount` الراجعة مقترنة تسلسليًا، لكن إطار العمل، لا التطبيق، يستدعيها بالترتيب. ويجعل [مبدأ هوليوود](../مبدأ-هوليوود/) هذا آمنًا.
- **الكود الحرج للأداء** حيث يكون تخصيص كائن جديد لكل انتقال حالة مكلفًا جدًا بشكل مقيس، والواجهة داخلية بمستدعين قليلين.

## متى لا تستخدمه

- **حين يكون الكائن واجهة برمجية عامة أو واسعة الاستخدام.** يدفع كل مستدعٍ ثمن البروتوكول، ويكسر كل تغيير في البروتوكول بعضهم.
- **حين تفشل خطوة مفقودة بصمت.** فقدان البيانات أو العمليات الخاوية أسوأ من الاستثناءات؛ أعد التصميم حتى لا يمكن أن يحدث الترتيب الخاطئ.
- **حين تحمل الخطوات موارد.** تحتاج الاتصالات، والأقفال، ومقابض الملفات تنظيفًا مضمونًا، وهو ما يعني واجهة برمجية تملك التسلسل.
- **حين يوجد الترتيب فقط لأن البناء قُسّم.** إن كانت `init()` تنهي فقط ما بدأه الباني، فادمجهما.
- **حين يكرر المستدعون كلهم التسلسل نفسه.** اكتبه مرة دالةً ودع المستدعين يستخدمونها.

## أنماط ذات صلة

- [حالة النوع](../حالة-النوع/): العلاج على مستوى الأنواع؛ كل حالة نوع مميز بعملياته الصالحة فقط.
- [الباني](../الباني/): الباني المرحلي أو المتدرج يحوّل ترتيب بناء مطلوبًا إلى أنواع، وتحل `build()` واحدة محل دوال الكتابة المبعثرة.
- [طريقة القالب](../طريقة-القالب/): إعادة الهيكلة الكلاسيكية للاقتران التسلسلي؛ تملك الخوارزمية الأساسية الترتيب وتملأ الأصناف الفرعية الخطوات.
- [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/): يربط التهيئة والتنظيف بعمر الكائن فلا يستطيع المستدعون نسيان أيٍّ منهما.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/): تجعل البروتوكول المخفي صريحًا حين تكون الحالات كثيرة أو الانتقالات مدفوعة بالبيانات.
- [الحقل المؤقت](../الحقل-المؤقت/): رائحة الكود لحقول صالحة فقط بين استدعاءات معينة، الآلية المعتادة وراء الاقتران التسلسلي.
- [التصميم بالعقد](../التصميم-بالعقد/): يسمّي الترتيب شرطًا مسبقًا؛ مفيد لتوثيقه، وإن كانت الأنواع وحدها تستطيع فرضه قبل وقت التشغيل.
- [الواجهة الانسيابية](../الواجهة-الانسيابية/): قد تخفي الاستدعاءات المتسلسلة الترتيب (جيد) أو تصنع سلاسل مطلوبة طويلة (سيئ)؛ اجمعها مع حالة النوع للحصول على النوع الجيد.

## المراجع وقراءات إضافية

- Wikipedia، «Sequential coupling». <https://en.wikipedia.org/wiki/Sequential_coupling>
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer: From Journeyman to Master*، Addison-Wesley، 1999. القسم عن الاقتران الزمني والتصميم للتزامن.
- Mark Seemann، «Design Smell: Temporal Coupling»، مدونة ploeh، 24 مايو 2011. جزء من سلسلته عن تصميم الواجهات البرمجية بأسلوب poka-yoke (منع الأخطاء). <https://blog.ploeh.dk/2011/05/24/DesignSmellTemporalCoupling/>
- Robert E. Strom وShaula Yemini، «Typestate: A Programming Language Concept for Enhancing Software Reliability»، *IEEE Transactions on Software Engineering*، 1986. أصل حالة النوع.
- Wikipedia، «Typestate analysis». <https://en.wikipedia.org/wiki/Typestate_analysis>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. Template Method وBuilder.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البناة للكائنات ذات المعاملات الكثيرة، ومشكلات البناء على مرحلتين.
- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. الشروط المسبقة وثوابت الصنف بوصفها العقد الذي يجب أن يحترمه المستدعي.
- توثيق TypeScript، «TypeScript 5.2 release notes»، لتصريحات `using` وإدارة الموارد الصريحة. <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
