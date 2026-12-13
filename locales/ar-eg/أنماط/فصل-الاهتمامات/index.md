---
title: فصل الاهتمامات
slug: فصل-الاهتمامات
category: principles
kind: principle
summary: قسّم النظام بحيث يتعامل كل جزء مع اهتمام واحد، فتستطيع الاستدلال على ذلك الاهتمام وتغييره واختباره دون الاحتفاظ بكل الاهتمامات الأخرى في رأسك.
aliases:
  - فصل الاهتمامات
  - SoC
  - Separation of Concerns
tags:
  - modularity
  - architecture
  - design
  - maintainability
related:
  - مبدأ-المسؤولية-الواحدة
  - إخفاء-المعلومات
  - المعمارية-الطبقية
  - النموذج-والعرض-والمتحكم
  - المعمارية-السداسية
  - التماسك-العالي
  - الوحدة-النمطية
  - كائن-الإله
---
# فصل الاهتمامات

## ملخص

يقول فصل الاهتمامات (SoC) إنه ينبغي تقسيم المشكلة المعقدة إلى اهتمامات متمايزة، جوانب أو قضايا يمكن فهم كلٍّ منها ومعالجته وحده. وفي البرمجيات، يعني ذلك عادةً إبقاء أشياء مثل قواعد الأعمال، والاستمرارية، والعرض، والنقل، والأمن في أجزاء منفصلة من الشيفرة، متصلة عبر واجهات ضيقة. والمردود أنك تستطيع التفكير في شيء واحد في كل مرة، وهي الطريقة الوحيدة التي يدير بها الناس الأنظمة الكبيرة.

## النص

بيان عملي، على خطى دايكسترا:

> ادرس كل جانب من جوانب المشكلة وعالجه بمعزل، من أجل اتساقه الذاتي، مع إدراك أنه جانب واحد فقط من الجوانب؛ ثم ابنِ النظام بحيث يعيش كل اهتمام في مكان خاص به.

و«الاهتمام» أي سبب متمايز يجعل أحدًا يهتم بجزء من النظام: أي خصم يحصل عليه عميل وفي، وكيف يُخزَّن طلب، وكيف يُعرض سعر، ومن يجوز له رؤيته، وما سرعة تحميل الصفحة. ويطلب المبدأ منك ترتيب الشيفرة بحيث لا تتشابك هذه الأسباب في الأسطر نفسها.

## الأصل

قدّم إدسخر و. دايكسترا العبارة في مقالته عام 1974 «On the Role of Scientific Thought» (EWD 447). ومقتبسًا من رسالة كتبها إلى زميل، وصف التفكير الذكي بأنه الاستعداد «لدراسة جانب من موضوع المرء بعمق بمعزل من أجل اتساقه الذاتي، مع العلم طوال الوقت بأن المرء لا يشغل نفسه إلا بجانب واحد من الجوانب». وتابع:

> نعرف أن البرنامج يجب أن يكون صحيحًا ونستطيع دراسته من وجهة النظر تلك وحدها؛ ونعرف أيضًا أنه ينبغي أن يكون كفؤًا ونستطيع دراسة كفاءته في يوم آخر، إن صح التعبير.

وسمّى هذا «فصل الاهتمامات»، الذي، «وإن لم يكن ممكنًا تمامًا، هو مع ذلك التقنية الوحيدة المتاحة لترتيب الأفكار ترتيبًا فعالًا» التي يعرفها.

لاحظ أن معنى دايكسترا الأصلي كان عن التفكير، لا عن الملفات والمجلدات. فالاهتمامات التي فصلها كانت صفات مثل الصحة والكفاءة. وسرعان ما طبّقت هندسة البرمجيات الفكرة على بنية البرامج. فقدّمت ورقة ديفيد بارناس عام 1972 عن تفكيك الأنظمة إلى وحدات، التي قدّمت [إخفاء المعلومات](../إخفاء-المعلومات/)، معيارًا ملموسًا لمكان وضع حدود الوحدات. وأنظمة التشغيل الطبقية، ونمط [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/) من Smalltalk-80، وفصل بنية HTML عن عرض CSS على الويب كلها تطبيقات للفكرة نفسها.

في التسعينيات، لاحظ باحثون في Xerox PARC بقيادة غريغور كيزالس أن بعض الاهتمامات، مثل التسجيل، والمعاملات، والأمن، ترفض البقاء في وحدة واحدة: بل تخترق وحدات كثيرة. وسمّت ورقتهم عام 1997 «Aspect-Oriented Programming» هذه [الاهتمامات العابرة](https://en.wikipedia.org/wiki/Cross-cutting_concern) واقترحت دعمًا لغويًا لفصلها، ما شكّل أدوات مثل AspectJ.

## الشرح

يعمل [فصل الاهتمامات](https://en.wikipedia.org/wiki/Separation_of_concerns) لأن الذاكرة العاملة لدى البشر صغيرة. إن خلطت دالة حساب الضرائب، وSQL، ورموز حالة HTTP، وتهريب HTML، فلا تستطيع تغيير قاعدة الضرائب دون قراءة الثلاثة الأخرى، ولا تستطيع اختبار قاعدة الضرائب دون قاعدة بيانات وخادم ويب. افصلها، فتصبح كل قطعة صغيرة بما يكفي لفهمها تمامًا.

يمكن فصل الاهتمامات على عدة محاور:

- **حسب الطبقة التقنية.** العرض، ومنطق التطبيق، وقواعد المجال، والوصول إلى البيانات، كما في [المعمارية الطبقية](../المعمارية-الطبقية/).
- **حسب قدرة الأعمال.** الفوترة، والشحن، والفهرس يملك كلٌّ منها شيفرته وبياناته.
- **حسب الصفة أو الجانب.** الصحة، والأداء، والأمن، وقابلية المراقبة تُعالج في أماكن أو مراحل مختلفة. والبرمجيات الوسيطة والمزخرفات أدوات شائعة هنا.
- **حسب الزمن.** التحليل، والتحقق، والحساب، والإخراج مراحل منفصلة في خط معالجة.
- **حسب وجهة النظر.** مستندات أو نماذج مختلفة لأصحاب مصلحة مختلفين، كما في نماذج العروض المعمارية.

المحور مهم. الفصل حسب الطبقة يجعل تبديل قاعدة البيانات سهلًا وتغيير ميزة من طرف إلى طرف صعبًا، لأن كل ميزة تلمس كل طبقة. والفصل حسب القدرة يفعل العكس. وتجمع أغلب الأنظمة الناضجة الاثنين: القدرات في المستوى الأعلى، والطبقات داخل كلٍّ منها.

فصل الاهتمامات أصل عدة مبادئ أكثر تحديدًا. يطبّقه [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) على الأصناف والوحدات، معرّفًا الاهتمام بأنه مصدر لطلبات التغيير. ويطبّقه إخفاء المعلومات على قرارات التصميم، واضعًا كل قرار مرجح التغير خلف واجهة. ويقيس [التماسك العالي](../التماسك-العالي/) مدى التزام الوحدة باهتمامها.

## مثال

لمتجر إلكتروني نقطة نهاية تقدّم طلبًا. إليك نسخة نُسج فيها كل اهتمام في معالج واحد:

```typescript
// Everything in one place: HTTP, validation, pricing, persistence, and email.
async function placeOrderHandler(req: Request): Promise<Response> {
  const body = await req.json() as { customerId?: string; items?: { sku: string; qty: number }[] };
  if (!body.customerId || !body.items?.length) {
    return new Response(JSON.stringify({ error: "invalid order" }), { status: 400 });
  }
  let total = 0;
  for (const item of body.items) {
    const row = await db.query("SELECT price_cents FROM products WHERE sku = $1", [item.sku]);
    total += row.price_cents * item.qty;
  }
  const loyal = (await db.query("SELECT tier FROM customers WHERE id = $1", [body.customerId])).tier === "gold";
  if (loyal) total = Math.round(total * 0.9);
  const { id } = await db.query("INSERT INTO orders (customer_id, total_cents) VALUES ($1, $2) RETURNING id", [body.customerId, total]);
  await smtp.send(body.customerId, `Order ${id} confirmed: $${(total / 100).toFixed(2)}`);
  return new Response(JSON.stringify({ id, total }), { status: 201 });
}

declare const db: { query(sql: string, params: unknown[]): Promise<any> };
declare const smtp: { send(customerId: string, text: string): Promise<void> };
```

لاختبار خصم الفئة الذهبية، تحتاج إلى قاعدة بيانات بمنتجات وعملاء ووتد SMTP. ولتبديل قاعدة البيانات، يجب أن تحرّر شيفرة التسعير. ولإضافة نقطة دخول ثانية، مثل مستهلك طابور رسائل يقدّم طلبات من شريك، يجب أن تنسخ كل شيء.

إليك السلوك نفسه والاهتمامات مفصولة:

```typescript
// Domain: pure pricing rules, no I/O.
export type LoyaltyTier = "standard" | "gold";
export interface PricedLine { readonly sku: string; readonly qty: number; readonly unitPriceCents: number }

export function orderTotalCents(lines: readonly PricedLine[], tier: LoyaltyTier): number {
  const subtotal = lines.reduce((sum, line) => sum + line.unitPriceCents * line.qty, 0);
  return tier === "gold" ? Math.round(subtotal * 0.9) : subtotal;
}

// Ports: what the application needs from the outside world.
export interface Catalog { unitPriceCents(sku: string): Promise<number> }
export interface Customers { tierOf(customerId: string): Promise<LoyaltyTier> }
export interface Orders { save(customerId: string, totalCents: number): Promise<string> }
export interface Notifier { orderConfirmed(customerId: string, orderId: string, totalCents: number): Promise<void> }

// Application: orchestrates one use case.
export interface PlaceOrder { customerId: string; items: readonly { sku: string; qty: number }[] }

export class OrderService {
  constructor(
    private readonly catalog: Catalog,
    private readonly customers: Customers,
    private readonly orders: Orders,
    private readonly notifier: Notifier,
  ) {}

  async place(command: PlaceOrder): Promise<{ id: string; totalCents: number }> {
    const lines = await Promise.all(
      command.items.map(async (item) => ({ ...item, unitPriceCents: await this.catalog.unitPriceCents(item.sku) })),
    );
    const totalCents = orderTotalCents(lines, await this.customers.tierOf(command.customerId));
    const id = await this.orders.save(command.customerId, totalCents);
    await this.notifier.orderConfirmed(command.customerId, id, totalCents);
    return { id, totalCents };
  }
}

// Transport: HTTP parsing and status codes only.
export function placeOrderHttp(service: OrderService) {
  return async (req: Request): Promise<Response> => {
    const body = (await req.json()) as Partial<PlaceOrder>;
    if (!body.customerId || !body.items?.length) {
      return Response.json({ error: "invalid order" }, { status: 400 });
    }
    const result = await service.place({ customerId: body.customerId, items: body.items });
    return Response.json(result, { status: 201 });
  };
}

// Usage in a test: the pricing rule needs nothing but numbers.
console.log(orderTotalCents([{ sku: "MUG-01", qty: 2, unitPriceCents: 12_50 }], "gold")); // 2250
```

هناك شيفرة أكثر، وهذه كلفة حقيقية. وفي المقابل، يجيب كل جزء عن اهتمام واحد. قاعدة الخصم دالة نقية تستطيع اختبارها في جزء من ألف من الثانية. ومحوّلا قاعدة البيانات والبريد (غير المعروضين) يطبّقان `Catalog` و`Customers` و`Orders` و`Notifier` ويمكن استبدالهما باستقلال. ويستطيع مستهلك طابور استدعاء `OrderService.place` دون لمس HTTP. وهذا الترتيب جوهر [المعمارية السداسية](../المعمارية-السداسية/)، وهي طريقة منهجية واحدة لفصل منطق التطبيق عن محيطه التقني.

## متى تستخدمه

- حين تخلط دالة أو وحدة واحدة قواعد الأعمال مع الإدخال والإخراج مثل قواعد البيانات، أو HTTP، أو الملفات، أو المراسلة.
- حين لا تستطيع اختبار قاعدة دون إقامة بنية تحتية.
- حين يملك أشخاص أو فرق مختلفة جوانب مختلفة من الميزة نفسها، مثل التصميم، والواجهة الخلفية، والبيانات.
- حين يتغير جانب بجدول مختلف عن غيره، مثل قواعد تسعير تتغير شهريًا بينما يتغير التخزين سنويًا.
- حين يجب أن يكون المنطق نفسه قابلًا للوصول من عدة نقاط دخول: واجهة برمجية، أو أداة سطر أوامر، أو مستهلك طابور، أو مهمة مجدولة.
- حين تُنسخ الحاجات العابرة مثل التسجيل، أو التفويض، أو إعادة المحاولة وتُلصق في معالجات كثيرة.

## متى لا تستخدمه

- في السكربتات الصغيرة والنماذج الأولية، حيث سيفوق الفصل الشيفرة التي ينظمها.
- حين لا تكون «الاهتمامات» مستقلة فعلًا، فلا ينتج تقسيمها إلا واجهات ثرثارة وتغييرات متناثرة عبر الملفات.
- لإنشاء طبقات لا تفعل إلا تمرير البيانات دون إضافة قرارات، فهذا يضيف لاتوجيهًا بلا فصل.
- حين سيبعثر الفصل على محور واحد (الطبقات التقنية) كل تغيير في ميزة عبر قاعدة الشيفرة كلها وكان التقسيم حسب قدرة الأعمال سيخدم أفضل.
- حين يتطلب الأداء دمج الاهتمامات، مثل حلقة ساخنة يجب أن يحدث فيها التحقق والحساب والإخراج في تمريرة واحدة. اعزل ذلك الدمج ووثّقه.

## تطبيق المبدأ

- **سمِّ الاهتمامات أولًا.** قبل كتابة الشيفرة، اسرد الأسباب المتمايزة لوجود الشيفرة. وكل اسم وحدة أو دالة مرشحة.
- **أبقِ النواة نقية.** ادفع الإدخال والإخراج إلى الحواف وأبقِ قواعد الأعمال في دوال تأخذ قيمًا وتعيد قيمًا. وهذا أنجع فصل منفرد في أغلب التطبيقات.
- **عرّف واجهات ضيقة بين الاهتمامات.** ينبغي ألا يرى اهتمام آخرَ إلا عبر واجهة صغيرة مشكّلة للغرض، كما مع المنافذ في المثال.
- **اختر المحور الأساسي عن قصد.** قرّر هل تتبع بنيتك العليا قدرات الأعمال أم الطبقات التقنية، وكن متسقًا.
- **عالج الاهتمامات العابرة مركزيًا.** استخدم البرمجيات الوسيطة، أو المزخرفات، أو المعترضين للتسجيل، والمصادقة، والمقاييس، وإعادة المحاولة بدلًا من تكرارها في كل معالج.
- **افحص بتغيير.** اختر تغييرًا معقولًا («نبدّل مزوّد البريد»، «يصبح خصم الفئة الذهبية 15%») وعُدّ الملفات التي يلمسها. إن كانت الإجابة «كثيرة»، فالاهتمامات متشابكة.

## سوء التطبيق والحدود

أكثر سوء تطبيق شيوعًا المراسم دون فصل: متحكم يستدعي خدمة تستدعي مديرًا يستدعي مستودعًا، كلٌّ منها يمرر البيانات نفسها فحسب. الطبقات موجودة، لكن الاهتمامات ما زالت مختلطة داخل أي منها يقوم بالعمل الحقيقي. ويُقاس الفصل بأي القرارات تعيش أين، لا بعدد الطبقات.

إخفاق ثانٍ فصل أشياء تتغير معًا. فإن وجب إضافة كل حقل جديد إلى كيان قاعدة بيانات، وكائن مجال، وكائن نقل بيانات، ونموذج عرض، ومخطط تحقق، فالنظام مفصول حسب التقنية لكنه مقترن حسب الميزة. وأحيانًا يكون العلاج دمج الطبقات، أو التقطيع حسب الميزة بدلًا من ذلك.

بعض الاهتمامات تقاوم الفصل. أظهر كيزالس وزملاؤه أن التسجيل، والمعاملات، والأمن تميل إلى اختراق أي بنية وحدات، ولاحظ دايكسترا نفسه أن الفصل «ليس ممكنًا تمامًا». تساعد أدوات مثل البرمجيات الوسيطة والمزخرفات؛ وقد تساعد البرمجة الموجهة بالجوانب الكاملة أكثر، على حساب جعل تدفق التحكم أصعب تتبعًا. اقبل أن بعض التشابك يبقى، وأبقِه مرئيًا.

أخيرًا، للفصل كلفة أداء وتنسيق. كل حد مكان تُنسخ فيه البيانات، أو تُترجم، أو تُرسل عبر شبكة. وداخل عملية واحدة تلك الكلفة صغيرة؛ وعبر الخدمات قد تهيمن. لا تحوّل حد اهتمام إلى حد شبكة ما لم يكن لديك سبب آخر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمكن فهم كل جزء واختباره وتغييره وحده | ملفات وأنواع وواجهات أكثر للتنقل |
| تصبح قواعد الأعمال قابلة للاختبار دون بنية تحتية | قد تظهر طبقات تمرير رقيقة حين يُفرط في الفصل |
| يمكن أن تتطور الاهتمامات وتُستبدل باستقلال | قد تمتد تغييرات الميزات عبر عدة وحدات حين يُقسم حسب الطبقة التقنية |
| يمكن تقسيم العمل بين الأشخاص والفرق | بعض الاهتمامات عابرة ولا تنفصل بنظافة أبدًا |
| يستطيع المنطق نفسه خدمة نقاط دخول متعددة | تضيف الحدود ترجمة، وعبر الشبكات، تأخيرًا |

التوتر المحوري بين الفصل وتماسك التغيير. كل تقسيم يساعد التغييرات التي تبقى داخل جزء واحد ويضر التغييرات التي تعبر الأجزاء. اختر حدودك حول التغييرات التي تتوقعها أكثر: إن تغيرت قواعد التسعير أسبوعيًا، فاعزلها؛ وإن لمست كل ميزة التخزين والعرض معًا، فأبقهما متقاربين. والفصل الجيد لا يتعلق بعدد الأجزاء بقدر ما يتعلق برسم الخطوط حيث ينثني النظام فعلًا.

## أنماط ذات صلة

- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): فصل الاهتمامات مطبّقًا على الأصناف والوحدات، والاهتمام معرّف بأنه مصدر واحد للتغيير.
- [إخفاء المعلومات](../إخفاء-المعلومات/): معيار رسم حدود الوحدات: أخفِ كل قرار قابل للتغيير خلف واجهة.
- [المعمارية الطبقية](../المعمارية-الطبقية/): الفصل حسب الطبقة التقنية على مقياس النظام.
- [المعمارية السداسية](../المعمارية-السداسية/): تفصل منطق التطبيق عن كل الإدخال والإخراج عبر المنافذ والمحوّلات.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): الفصل الكلاسيكي لاهتمامات واجهة المستخدم.
- [التماسك العالي](../التماسك-العالي/): مقياس لمدى بقاء الوحدة ضمن اهتمامها.
- [الوحدة النمطية](../الوحدة-النمطية/): الوحدة التي تحيط باهتمام مفصول.
- [كائن الإله](../كائن-الإله/): النمط المضاد الناتج حين تتراكم الاهتمامات في صنف واحد.

## المراجع وقراءات إضافية

- Edsger W. Dijkstra، «On the Role of Scientific Thought» (EWD 447)، 1974؛ منشورة في *Selected Writings on Computing: A Personal Perspective*، Springer-Verlag، 1982. <https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- David L. Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM* 15(12)، 1972. <https://doi.org/10.1145/361598.361623>
- Gregor Kiczales وJohn Lamping وAnurag Mendhekar وChris Maeda وCristina Lopes وJean-Marc Loingtier وJohn Irwin، «Aspect-Oriented Programming»، *ECOOP '97*، Lecture Notes in Computer Science، Springer، 1997. <https://doi.org/10.1007/BFb0053381>
- Carlo Ghezzi وMehdi Jazayeri وDino Mandrioli، *Fundamentals of Software Engineering*، الطبعة الثانية، Prentice Hall، 2003.
- Martin Fowler، «PresentationDomainDataLayering»، martinfowler.com، 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017.
- Alistair Cockburn، «Hexagonal Architecture»، 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- ويكيبيديا، «Separation of concerns». <https://en.wikipedia.org/wiki/Separation_of_concerns>
- ويكيبيديا، «Separation of presentation and content». <https://en.wikipedia.org/wiki/Separation_of_presentation_and_content>
