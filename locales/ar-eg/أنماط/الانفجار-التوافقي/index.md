---
title: الانفجار التوافقي
slug: الانفجار-التوافقي
category: code-smells
kind: code-smell
summary: طرق أو أصناف كثيرة شبه متطابقة، واحدة لكل تركيبة من بضعة خيارات مستقلة، فينمو الكود بالضرب كلما أُضيف خيار.
aliases:
  - الانفجار التوافقي
  - انفجار الأصناف
  - انفجار الطرق
  - Combinatorial Explosion
  - Class Explosion
  - Method Explosion
tags:
  - maintainability
  - duplication
  - refactoring
  - object-oriented-design
related:
  - المواصفة
  - المزخرف
  - الجسر
  - المفسّر
  - الاستراتيجية
  - وسيطة-العلم
  - هرميات-الوراثة-المتوازية
  - الشيفرة-المكررة
---
# الانفجار التوافقي

## ملخص

الانفجار التوافقي رائحة كود فيه طريقة أو صنف لكل تركيبة من بضعة خيارات مستقلة: `findByCategory`، و`findByCategoryAndBrand`، و`findByCategoryAndBrandUnderPrice`، وهكذا، أو `CsvExporter`، و`GzipCsvExporter`، و`EncryptedGzipCsvExporter`. يسميها William C. Wake في *Refactoring Workbook*، ويدرجها أيضًا *Refactoring to Patterns* لـJoshua Kerievsky. ويستعير الاسم من الرياضيات، حيث يصف [الانفجار التوافقي](https://en.wikipedia.org/wiki/Combinatorial_explosion) سرعة نمو عدد التركيبات. وفي الكود، ثلاثة خيارات نعم أو لا تعني بالفعل ثمانية متغيرات. والعلاج جعل كل خيار قطعة قابلة للتركيب وتركيب القطع وقت التشغيل.

## الأعراض

- أسماء طرق مبنية من جذع مشترك وذيل متنامٍ من المحددات المربوطة بـ`And`، أو `With`، أو `By`.
- أسماء أصناف تسلسل الميزات: `RetryingAuditedSmsNotifier`.
- أجسام متطابقة بنسبة 90 بالمئة، لا تختلف إلا في أي المرشحات، أو الخطوات، أو الأغلفة تتضمنها.
- طلبات ميزات يُرد عليها بـ«ليس لدينا طريقة لتلك التركيبة بعد»، تتبعها طريقة جديدة.
- ثقوب في الشبكة: بعض التركيبات موجودة، وأخرى لا، ولا أحد يعرف هل المفقودة ممنوعة أم لم تُكتب فقط.
- دالة بعدة [وسيطة العلم](../وسيطة-العلم/) جسمها تشابك من الشروط على تركيباتها. وهذه الرائحة نفسها مختبئة داخل توقيع واحد.

## لماذا يضر

**النمو بالضرب.** مع خيارات بأحجام N وM وK، تحتاج التغطية الكاملة N في M في K متغيرًا. وإضافة خيار نعم أو لا آخر تضاعف العدد. ولا يكتبها أي فريق كلها، فتنتهي قاعدة الكود بمجموعة فرعية اعتباطية تحددها الطلبات التي صادف وصولها.

**التكرار مبني فيها.** كل متغير يكرر المنطق المشترك. ويجب إصلاح خطأ في مرشح السعر في كل طريقة ترشح بالسعر، وسيُفوَّت واحد. انظر [الشيفرة المكررة](../الشيفرة-المكررة/).

**الواجهة البرمجية غير متوقعة.** لا يستطيع المستدعون تخمين هل توجد تركيبة. فيقرؤون قائمة الطرق، ويجدون أقرب تطابق، ثم يرشحون الباقي في الذاكرة، كثيرًا محمّلين بيانات أكثر بكثير مما يحتاجون.

**الاختبار مستحيل الإنهاء.** إما تغطي الاختبارات كل متغير (مكلف ومتكرر) أو عينة (تاركةً معظم المتغيرات غير مختبرة). ولا أحدهما يخبرك بأن كل خيار يعمل وحده ويتركب بشكل صحيح مع الآخرين، وهو ما تريد معرفته فعلًا.

**يعيق الأبعاد الجديدة.** طلب مثل «رشّح باللون أيضًا» لم يعد ميزة؛ بل مشروعًا لمضاعفة عدد الطرق. وتبدأ الفرق بقول لا لطلبات معقولة بسبب شكل الكود.

## الأسباب

- **إضافة ما طُلب بالضبط.** يصل كل متطلب جديد بصيغة «ابحث بالفئة والعلامة التجارية»، وأسرع إجابة طريقة بذلك الاسم.
- **الوراثة أداةً وحيدة للتنوع.** كل ميزة تُضاف بالاشتقاق، وكل زوج ميزات يحتاج صنفه الفرعي.
- **طرق استعلام تعكس شاشات واجهة المستخدم.** تحصل كل شاشة على طريقة مستودع مخصصة.
- **تجريد مفقود.** ليس في قاعدة الكود مفهوم «مرشح» أو «خطوة» قيمةً، فلا يمكن تمثيل التركيبة بيانات؛ يجب تمثيلها كودًا.

## مثال

نما مستودع منتجات متجر إلكتروني بطريقة لكل شاشة.

```typescript
interface Product {
  sku: string;
  category: string;
  brand: string;
  priceCents: number;
  stock: number;
  rating: number;
}

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  findByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category);
  }
  findByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents <= maxCents);
  }
  findInStockByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0);
  }
  findInStockByCategoryAndBrand(category: string, brand: string): Product[] {
    return this.products.filter((p) => p.category === category && p.brand === brand && p.stock > 0);
  }
  findInStockByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents < maxCents && p.stock > 0);
  }
  findTopRatedInStockByCategory(category: string, minRating: number): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0 && p.rating >= minRating);
  }
}
```

ست طرق تغطي حفنة من 16 تركيبة لأربعة مرشحات اختيارية فوق الفئة. وانظر عن قرب إلى `findInStockByCategoryUnderPrice`: تستخدم `<` حيث تستخدم `findByCategoryUnderPrice` `<=`، فيظهر منتج بسعر 50.00 دولارًا في شاشة ولا يظهر في الأخرى. ولم يفعل أحد ذلك عن قصد. وحين يطلب فريق الهاتف المحمول «متوفر، حسب العلامة التجارية، تحت سعر، الأعلى تقييمًا»، الإجابة الوحيدة طريقة سابعة.

كل مرشح مستقل عن الآخرين، فاجعل كلًّا منها قيمة وركّبها. وهذا نمط [المواصفة](../المواصفة/):

```typescript
type Spec<T> = (item: T) => boolean;

const all = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.every((s) => s(item));
const any = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.some((s) => s(item));
const not = <T>(spec: Spec<T>): Spec<T> => (item) => !spec(item);

const inCategory = (category: string): Spec<Product> => (p) => p.category === category;
const ofBrand = (brand: string): Spec<Product> => (p) => p.brand === brand;
const pricedAtMost = (maxCents: number): Spec<Product> => (p) => p.priceCents <= maxCents;
const inStock: Spec<Product> = (p) => p.stock > 0;
const ratedAtLeast = (min: number): Spec<Product> => (p) => p.rating >= min;

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  find(spec: Spec<Product>): Product[] {
    return this.products.filter(spec);
  }
}

// Usage: any combination, no new repository methods
declare const catalog: readonly Product[];
const repo = new ProductRepository(catalog);

const budgetRunningShoes = repo.find(all(inCategory("running-shoes"), pricedAtMost(5_000), inStock));
const mobileQuery = repo.find(
  all(inCategory("running-shoes"), ofBrand("Stride"), pricedAtMost(12_000), ratedAtLeast(4.5), inStock),
);
const clearance = repo.find(all(inCategory("jackets"), not(inStock)));
const giftIdeas = repo.find(all(any(inCategory("socks"), inCategory("insoles")), pricedAtMost(1_500)));
```

للمستودع طريقة واحدة. ويُكتب كل مرشح مرة، فلـ«تحت سعر» تعريف واحد ولا يمكن أن يحدث خطأ `<` مقابل `<=`. ويُختبر كل مرشح مرة وحده، وتفحص بضعة اختبارات المركِّبات. وإضافة مرشح لون سطر واحد، لا مضاعفة. ويصف Kerievsky هذه الحركة بأنها Replace Implicit Language with [المفسّر](../المفسّر/): كانت أسماء الطرق لغة استعلام ضمنية، والآن اللغة صريحة.

ويتغير شكل الاختبار أيضًا. بدلًا من اختبار لكل طريقة مستودع، تكتب اختبارًا صغيرًا لكل مواصفة (`pricedAtMost(5_000)` تقبل منتجًا بـ5,000 سنت بالضبط وترفض واحدًا بـ5,001) وبضعة للمركِّبات (`all()` بلا وسائط تطابق كل شيء، و`not` تعكس). وتلك الاختبارات، مع اختبار تكامل واحد بأن المستودع يطبّق أي مواصفة يُعطاها، تغطي كل تركيبة، بما فيها التي لم يطلبها أحد بعد.

في نظام حقيقي يتحدث المستودع إلى قاعدة بيانات، والترشيح في الذاكرة ليس خيارًا. وما زالت الفكرة نفسها تنطبق: اجعل كل مواصفة تنتج جزء استعلام (عبارة `WHERE` ومعاملات، أو استدعاء باني استعلامات) إلى جانب مسند في الذاكرة، أو بدلًا منه. وكثير من بناة الاستعلامات وأدوات الربط الكائني العلائقي تعمل بهذه الطريقة أصلًا.

نكهة الأصناف من الرائحة لها الشكل نفسه وعلاج مختلف. وحدة إشعارات بـ`EmailNotifier`، و`SmsNotifier`، و`RetryingEmailNotifier`، و`RetryingSmsNotifier`، و`AuditedRetryingEmailNotifier` تضاعف القنوات في الميزات العابرة. والتغليف يجعل كل ميزة طبقة، وهذا نمط [المزخرف](../المزخرف/):

```typescript
interface Notifier { send(to: string, message: string): Promise<void> }

class EmailNotifier implements Notifier {
  async send(to: string, message: string) { /* call email provider */ }
}
class SmsNotifier implements Notifier {
  async send(to: string, message: string) { /* call SMS provider */ }
}

class Retrying implements Notifier {
  constructor(private readonly inner: Notifier, private readonly attempts: number) {}
  async send(to: string, message: string) {
    for (let i = 1; ; i++) {
      try { return await this.inner.send(to, message); }
      catch (error) { if (i >= this.attempts) throw error; }
    }
  }
}

class Audited implements Notifier {
  constructor(private readonly inner: Notifier, private readonly log: (entry: string) => void) {}
  async send(to: string, message: string) {
    await this.inner.send(to, message);
    this.log(`notified ${to}`);
  }
}

const orderShipped: Notifier = new Audited(new Retrying(new SmsNotifier(), 3), console.log);
await orderShipped.send("+15555550100", "Your order has shipped.");
```

قناتان وميزتان تحتاج أربعة أصناف، لا ثمانية، وتضيف ميزة ثالثة صنفًا واحدًا بدلًا من مضاعفة العدد. وحين يكون البُعدان كلاهما «أنواع أشياء» لا لبًا مع طبقات اختيارية (مثلًا، صيغ التقارير في قنوات التوصيل)، يقسمهما [الجسر](../الجسر/) إلى هرميتين يجمعهما التركيب.

## عمليات إعادة الهيكلة المفيدة

- [إضافة معاملات إلى الدالة](../إضافة-معاملات-إلى-الدالة/): الخطوة الأولى حين لا تختلف المتغيرات إلا بقيمة، مثل دمج `findCheapShoes` و`findCheapJackets` في دالة واحدة بمعامل فئة.
- [استبدال المنطق الشرطي باستراتيجية](../استبدال-المنطق-الشرطي-باستراتيجية/): حين تختلف المتغيرات بخوارزمية، مرّر الخوارزمية [الاستراتيجية](../الاستراتيجية/).
- [إدخال كائن معاملات](../إدخال-كائن-معاملات/): حين تُمرَّر معايير اختيارية كثيرة معًا، يكون كائن معايير بحقول اختيارية بديلًا أبسط من المواصفات الكاملة.
- [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/): حين تضاعف هرمية أصناف الميزات، انقل كل ميزة إلى مفوَّض يمكن تركيبه.
- [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/) و[استخراج دالة](../استخراج-دالة/): حين يكون الانفجار داخل دالة واحدة، افصل مساهمة كل خيار أولًا.

## متى تستخدمه

التعايش مع بضع طرق تركيبات معقول حين:

- **لا يوجد إلا متغيران أو ثلاثة** ولا علامة على المزيد. مجموعة ثابتة صغيرة من الاستعلامات المسماة أسهل قراءةً من إطار مواصفات.
- **تكون كل تركيبة مفهوم عمل مسمى** بمعناه الخاص، مثل `findReorderCandidates`، لا كومة اعتباطية من المرشحات. والأسماء التي تعني شيئًا للعمل تستحق الإبقاء، ويمكن تنفيذها بالمواصفات داخليًا.
- **يتطلب الأداء استعلامات مضبوطة يدويًا** لبضع تركيبات ساخنة، كلٌّ مدعوم بفهرس محدد. أبقِ تلك مسماة واستعلامات قابلة للتركيب للباقي.
- **ليست الخيارات مستقلة.** إن كانت بعض التركيبات غير قانونية، فقائمة صريحة بالمتغيرات المدعومة توثّق القواعد أفضل من مركِّب يسمح بأي شيء.

## متى لا تستخدمه

أعد الهيكلة حين:

- تكون أسماء الطرق أو الأصناف تسلسلات لخيارات مستقلة.
- تتباعد متغيرات المرشح أو الميزة نفسها، كما مع خطأ `<` و`<=`.
- يضيف كل متطلب جديد متغيرًا بدلًا من إعادة استخدام القطع.
- يحمّل المستدعون نتائج واسعة ويرشحون في الذاكرة لأن التركيبة التي يحتاجونها غير موجودة.
- ستضاعف إضافة خيار واحد عدد الطرق أو الأصناف.

## أنماط ذات صلة

- [المواصفة](../المواصفة/): العلاج الرئيسي لانفجارات الاستعلامات؛ كل معيار كائن أو دالة يتركب مع الآخرين.
- [المزخرف](../المزخرف/): العلاج الرئيسي لانفجارات الميزات في هرميات الأصناف.
- [الجسر](../الجسر/): يفصل بُعدين مستقلين حتى يتركبا بدلًا من أن يتضاعفا.
- [المفسّر](../المفسّر/): ما يوصي به Kerievsky حين تصل التركيبات إلى لغة استعلام ضمنية.
- [الاستراتيجية](../الاستراتيجية/): يجعل بُعدًا واحدًا من التنوع قابلًا للتوصيل.
- [وسيطة العلم](../وسيطة-العلم/): الانفجار نفسه داخل توقيع دالة واحد، بفرع لكل تركيبة.
- [هرميات الوراثة المتوازية](../هرميات-الوراثة-المتوازية/): مشكلة ذات صلة لكنها بالجمع؛ تنمو هرميتان أزواجًا. والانفجار التوافقي بالضرب؛ صنف لكل تركيبة.
- [الشيفرة المكررة](../الشيفرة-المكررة/): المتغيرات نسخ شبه متطابقة من بعضها.

## المراجع وقراءات إضافية

- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. يصف Combinatorial Explosion رائحةً.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يدرج Combinatorial Explosion بين روائحه ويصف Replace Implicit Language with Interpreter. <https://www.industriallogic.com/refactoring-to-patterns/>
- Eric Evans وMartin Fowler، «Specifications»، martinfowler.com. <https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يصف نمط Specification.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يصف Decorator وBridge وStrategy وInterpreter، ويناقش انفجار الأصناف الفرعية دافعًا لـDecorator وBridge.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. <https://martinfowler.com/books/refactoring.html>
- Wikipedia، «Combinatorial explosion». <https://en.wikipedia.org/wiki/Combinatorial_explosion>
- Wikipedia، «Decorator pattern». <https://en.wikipedia.org/wiki/Decorator_pattern>
