---
title: النموذج والعرض والمتحكم
slug: النموذج-والعرض-والمتحكم
category: user-interface
kind: pattern
summary: قسّم التطبيق التفاعلي إلى نموذج يحمل البيانات والقواعد، وعروض تُظهرها، ومتحكمات تحوّل مدخلات المستخدم إلى عمليات على النموذج.
aliases:
  - النموذج والعرض والمتحكم
  - MVC
  - Model-View-Controller
tags:
  - user-interface
  - separation-of-concerns
  - presentation
  - smalltalk
related:
  - النموذج-والعرض-والمقدِّم
  - النموذج-والعرض-ونموذج-العرض
  - النموذج-والعرض-والتحديث
  - المراقب
  - المتحكم-الأمامي
  - متحكم-الصفحة
  - العرض-والتجريد-والتحكم
  - فصل-الاهتمامات
---
# النموذج والعرض والمتحكم

## ملخص

يقسم النموذج-العرض-المتحكم (MVC) البرنامج التفاعلي إلى ثلاثة أدوار. يحمل النموذج بيانات النطاق وقواعده ولا يعرف شيئًا عن الشاشات. وتعرض العروض النموذج وتتحدث حين يتغير. وتستقبل المتحكمات مدخلات المستخدم وتترجمها إلى عمليات على النموذج. والنتيجة أنك تستطيع تغيير شكل شيء ما، أو إضافة طريقة ثانية للنظر إليه، دون لمس القواعد تحته.

## أسماء أخرى

MVC. وعلى جانب الخادم، كثيرًا ما يُسمّى متغير معالجة الطلبات «Web MVC» أو «Model 2»، نسبة إلى المعمارية الثانية لـJavaServer Pages التي نشرته.

## الغرض

إبقاء منطق النطاق مستقلًا عن العرض، حتى تستطيع عدة عروض إظهار البيانات نفسها باتساق، وتستطيع واجهة المستخدم التغير دون إعادة كتابة القواعد، ويمكن اختبار القواعد دون شاشة.

## المشكلة

تخيّل أداة جرد مستودع. تعرض شاشة المخزون الكمية المتاحة لكل منتج، ويظهر شريط تنبيه بانخفاض المخزون حين ينخفض أي شيء تحت نقطة إعادة الطلب، ويعرض شريط جانبي القيمة الإجمالية للمستودع. ويستطيع الموظف تعديل كمية بالكتابة في حقل أو بمسح رمز شريطي.

تضع النسخة الأولى كل شيء في صنف واحد لكل شاشة. يحلل معالج النقر لزر «تعديل» مربع النص، ويتحقق من أن النتيجة ليست سالبة، ويحدّث مصفوفة، ويعيد حساب الإجمالي، ويقرر هل يُظهر الشريط، ويعيد كتابة ثلاثة أجزاء من الصفحة. وينسخ معالج الرمز الشريطي نصف ذلك المنطق، بشكل مختلف قليلًا. وحين يضيف أحدهم نافذة ثانية تعرض المنتجات نفسها رسمًا بيانيًا، تكون لها نسختها الخاصة من المصفوفة، وتختلف النافذتان بعد أول تعديل.

ثلاث مشكلات متشابكة. تعيش القواعد (لا يمكن أن تصبح الكميات سالبة، والمخزون المنخفض يعني تحت نقطة إعادة الطلب) داخل معالجات الأحداث، فلا تستطيع اختبارها دون محاكاة النقرات. وكل شاشة تعرض البيانات نفسها تملك نسختها الخاصة، فتتباعد الشاشات. ومعالجة المدخلات ملحومة بالعرض، فإضافة طريقة إدخال جديدة (ماسح الرموز الشريطية) تعني لمس كود العرض.

## السياق والقوى المؤثرة

- **تعيش قواعد النطاق أطول من الشاشات.** سينجو منطق إعادة الطلب من ثلاث إعادات تصميم لصفحة المخزون. وينبغي ألا يُعاد كتابته في كل مرة.
- **تظهر البيانات نفسها في عدة أماكن في آن.** يجب أن يتفق جدول، ورسم بياني، وملخص بعد كل تغيير، دون مزامنة يدوية.
- **تصل المدخلات بأشكال كثيرة.** تعبّر لوحة المفاتيح، والفأرة، والماسح، واختصارات لوحة المفاتيح كلها عن النية نفسها («اضبط الكمية على 12»).
- **كود العرض صعب الاختبار.** أي شيء يحتاج نافذة أو متصفحًا حقيقيًا ليعمل بطيء وهش الاختبار، فتريد أقل منطق ممكن هناك.
- **ثلاثة أدوار تكلّف أكثر من واحد.** لمربع حوار صغير واحد، يضيف التقسيم إلى نموذج، وعرض، ومتحكم ملفات ومراوغة بمردود قليل.

## الحل

افصل البرنامج على خطين. الخط الأول والأهم يمر بين النموذج وكل ما هو عرضي: هذا [فصل الاهتمامات](../فصل-الاهتمامات/) مطبقًا على واجهات المستخدم، ويسمّيه Martin Fowler العرض المفصول. ويمر الخط الثاني بين المخرجات (العروض) والمدخلات (المتحكمات).

المشاركون:

- **النموذج**: كائنات النطاق وقواعدها. يكشف عمليات (`adjustQuantity`) واستعلامات (`lowStockItems`)، ويعلن التغييرات لأي مشترك، باستخدام نمط [المراقب](../المراقب/). وليس لديه مرجع لأي نوع عرض أو متحكم.
- **العرض**: يعرض جزءًا من النموذج. يشترك في النموذج ويعيد رسم نفسه حين يُخطر، قارئًا ما يحتاجه مباشرة من النموذج. وتستطيع عدة عروض مراقبة نموذج واحد.
- **المتحكم**: يستقبل إيماءات المستخدم لعرض، ويفسرها، ويستدعي عمليات النموذج. لا يعيد رسم أي شيء؛ فإخطار التغيير يتولى ذلك.

الخاصية الحاسمة هي التدفق. تدخل المدخلات إلى المتحكم، ويغيّر المتحكم النموذج، ويُخطر النموذج كل عرض، ويسحب كل عرض بيانات جديدة. لا يحدّث عرض عرضًا آخر، ولا يعبث متحكم بعناصر واجهة عرض «لإبقائه متزامنًا». ولهذا لا تستطيع نافذتان تعرضان المنتجات نفسها الاختلاف أبدًا: لا تحمل أيٌّ منهما نسختها الخاصة.

نشأ النمط مع Trygve Reenskaug في Xerox PARC عام 1979، أثناء العمل على [Smalltalk](https://en.wikipedia.org/wiki/Smalltalk)، ووصفه Glenn Krasner وStephen Pope بالتفصيل لـSmalltalk-80 عام 1988. وفي تلك الصيغة الأصلية، كان لكل عرض متحكمه الخاص، وتعاملت المتحكمات مع أحداث الفأرة ولوحة المفاتيح منخفضة المستوى. وتعالج أدوات عناصر الواجهة الحديثة الأحداث منخفضة المستوى بنفسها، ولهذا أعادت أنماط لاحقة مثل [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) تشكيل دور المتحكم.

## البنية

```mermaid
flowchart LR
    User((User)) -- gestures --> Controller
    Controller -- calls operations --> Model
    Model -- change notification --> View
    Model -- change notification --> ChartView[Second view]
    View -- reads state --> Model
    ChartView -- reads state --> Model
    View -- renders for --> User
```

يتصرف المستخدم على عرض؛ وتوجّه أداة الواجهة الإيماءة إلى متحكم ذلك العرض. ويستدعي المتحكم عملية على النموذج. ويحدّث النموذج نفسه ويُخطر مراقبيه. ويعيد كل عرض، بما فيها العروض التي لم يسمع بها المتحكم قط، قراءة النموذج وإعادة العرض. وتشير الاعتماديات إلى الداخل: تعرف العروض والمتحكمات النموذج، ولا يعرف النموذج إلا قائمة مجردة من المستمعين.

## مثال

يملك النموذج مستويات المخزون، ويفرض القواعد، ويُخطر المستمعين. ولا يعرف أن متصفحًا موجود.

```typescript
export interface StockItem {
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly reorderPoint: number;
  readonly unitCostCents: number;
}

type Listener = () => void;

export class InventoryModel {
  private readonly items = new Map<string, StockItem>();
  private readonly listeners = new Set<Listener>();

  constructor(initial: StockItem[]) {
    for (const item of initial) this.items.set(item.sku, item);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  all(): StockItem[] {
    return [...this.items.values()];
  }

  lowStockItems(): StockItem[] {
    return this.all().filter((item) => item.quantity < item.reorderPoint);
  }

  totalValueCents(): number {
    return this.all().reduce((sum, item) => sum + item.quantity * item.unitCostCents, 0);
  }

  adjustQuantity(sku: string, delta: number): void {
    const item = this.items.get(sku);
    if (!item) throw new Error(`Unknown SKU ${sku}`);
    const quantity = item.quantity + delta;
    if (quantity < 0) throw new RangeError(`${item.name} cannot go below zero`);
    this.items.set(sku, { ...item, quantity });
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
```

يراقب عرضان مستقلان النموذج نفسه. ويسحب كلٌّ منهما ما يحتاجه حين يُخطر.

```typescript
const formatMoney = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

export class StockTableView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const rows = this.model.all().map((item) => {
      const low = item.quantity < item.reorderPoint ? " class=\"low\"" : "";
      return `<tr${low} data-sku="${item.sku}"><td>${item.name}</td><td>${item.quantity}</td>` +
        `<td><button data-delta="-1">-</button><button data-delta="1">+</button></td></tr>`;
    });
    this.root.innerHTML = `<table><tbody>${rows.join("")}</tbody></table>`;
  }
}

export class StockSummaryView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const low = this.model.lowStockItems();
    const banner = low.length > 0 ? `<p class="warning">${low.length} item(s) below reorder point</p>` : "";
    this.root.innerHTML = `${banner}<p>Total value: ${formatMoney(this.model.totalValueCents())}</p>`;
  }
}
```

يفسر المتحكم الإيماءات (نقرات الأزرار ومسح الرموز الشريطية) ويستدعي النموذج. ولا يعرض أبدًا.

```typescript
export class StockController {
  constructor(
    private readonly model: InventoryModel,
    private readonly reportError: (message: string) => void,
  ) {}

  attachTo(tableRoot: HTMLElement): void {
    tableRoot.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
      const row = button?.closest<HTMLTableRowElement>("tr[data-sku]");
      if (!button || !row) return;
      this.adjust(row.dataset.sku!, Number(button.dataset.delta));
    });
  }

  onBarcodeScanned(sku: string, receivedCount: number): void {
    this.adjust(sku, receivedCount);
  }

  private adjust(sku: string, delta: number): void {
    try {
      this.model.adjustQuantity(sku, delta);
    } catch (error) {
      this.reportError(error instanceof Error ? error.message : String(error));
    }
  }
}

// Wiring it together
declare const scanner: { on(event: "scan", handler: (e: { sku: string; count: number }) => void): void };

const model = new InventoryModel([
  { sku: "WID-100", name: "Widget", quantity: 14, reorderPoint: 10, unitCostCents: 250 },
  { sku: "GAD-200", name: "Gadget", quantity: 3, reorderPoint: 5, unitCostCents: 1_800 },
]);
const table = document.querySelector<HTMLElement>("#stock-table")!;
new StockTableView(table, model);
new StockSummaryView(document.querySelector<HTMLElement>("#stock-summary")!, model);

const controller = new StockController(model, (message) => alert(message));
controller.attachTo(table);
scanner.on("scan", ({ sku, count }) => controller.onBarcodeScanned(sku, count));
```

لاحظ ما هو غائب. لا يذكر مسار الرمز الشريطي الجدول أو الملخص أبدًا، ومع ذلك يتحدث كلاهما. وتجلس القواعد في `InventoryModel`، التي تستطيع اختبارها باستدعاءات دوال عادية. وسيحتاج عرض ثالث، رسم بياني، فقط صنفًا جديدًا يشترك؛ ولا يتغير شيء قائم.

## متى تستخدمه

- يجب أن تُظهر عدة عروض البيانات نفسها وتبقى متسقة (جدول، ورسم بياني، وملخص لمجموعة بيانات واحدة).
- قواعد النطاق كبيرة بما يكفي لتريد اختبارها دون واجهة مستخدم.
- تتوقع أن يتغير العرض أكثر من القواعد، أو أن يدعم أكثر من عرض (سطح المكتب والويب، مثلًا).
- يمكن أن تصل النية نفسها عبر عدة قنوات إدخال (المؤشر، ولوحة المفاتيح، والماسح، والصوت).
- تبني تطبيق ويب على جانب الخادم، حيث يُطابق Web MVC طبيعيًا الطلبَ، وإجراء المتحكم، والنموذج، والقالب المعروض.

## متى لا تستخدمه

- مربع حوار صغير أحادي العرض أو سكربت ستحتوي فيه الأدوار الثلاثة كلٌّ بضعة أسطر. مكوّن واحد منظم جيدًا أوضح.
- منطق العرض لديك كبير وتحتاج اختباره: يترك MVC الأصلي التنسيق والحالة مثل «هل هذا الزر مفعّل» داخل العروض، التي يصعب اختبارها. فضّل [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/)، أو [العرض السلبي](../العرض-السلبي/)، أو [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/).
- يوفر إطارك أصلًا ربط البيانات أو نموذج العرض من الحالة. ومقاومته لفرض المتحكمات الكلاسيكية تضيف مراسم؛ اتبع [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/) أو [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/) بدلًا من ذلك.
- يتغير النموذج كثيرًا جدًا وإعادة رسم العروض مكلفة. قد يكون «أخطر كل شيء، وأعد رسم كل شيء» الساذج بطيئًا؛ ستحتاج إخطارات أدق أو استراتيجية تحديث مختلفة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| قواعد النطاق قابلة للاختبار دون شاشة | لا تزال العروض تحمل منطق عرض صعب الاختبار |
| تبقى العروض المتعددة متسقة تلقائيًا | تجعل سلاسل المراقبين تتبع سبب إعادة رسم عرض أصعب |
| لا تحتاج العروض أو قنوات الإدخال الجديدة تغييرات على النموذج | تضيف الأدوار الثلاثة مراوغة للشاشات البسيطة |
| يمكن إعادة تصميم العرض دون لمس القواعد | المصطلح محمّل بمعانٍ؛ يعني «MVC» أشياء مختلفة في Smalltalk، وCocoa، وأطر الويب |
| مفردات واضحة لتقسيم العمل بين المطورين | قد تسبب الإخطارات المتتالية إعادات رسم زائدة أو خارج الترتيب |

التوتر المحوري بين فك الارتباط وقابلية التتبع. التحديثات القائمة على المراقب هي ما يجعل عدة عروض تبقى متزامنة مجانًا، وهي أيضًا ما يجعل الإجابة عن «لماذا حدثت إعادة الرسم هذه، وبأي ترتيب؟» صعبة. أبقِ إخطارات النموذج خشنة ومتوقعة، وتجنب النماذج التي تُخطر أثناء إخطاراتها الخاصة، وادفع الحالة المعقدة الخاصة بالعرض إلى كائن عرض منفصل بدلًا من العرض.

## ملاحظات التنفيذ

- **اعرف أي MVC تقصد.** في MVC الخاص بـSmalltalk، تراقب العروض النموذج مباشرة. وفي MVC الخاص بـCocoa لدى Apple، يتوسط المتحكم بين النموذج والعرض ولا تراقب العروض النموذج. وفي Web MVC، «العرض» قالب يُعرض مرة لكل طلب، فلا مراقبة إطلاقًا؛ يختار المتحكم نموذجًا وعرضًا لكل طلب، كثيرًا خلف [المتحكم الأمامي](../المتحكم-الأمامي/) أو [متحكم الصفحة](../متحكم-الصفحة/). قل أي متغير تستخدم في نقاشات التصميم.
- **أبقِ النموذج جاهلًا.** إن استورد النموذج نوع عرض، أو نوع DOM، أو مكتبة تنسيق، فقد تسرب الفصل أصلًا.
- **ألغِ الاشتراك.** يجب أن تزيل العروض التي تراقب نموذجًا طويل العمر مستمعها حين تُدمَّر، وإلا تسرّب الذاكرة وتعيد رسم عروض غير مرئية.
- **لا تدع المتحكمات تعرض.** لحظة يكتب متحكم إلى عنصر واجهة بعد استدعاء النموذج، يصبح لديك مسارا تحديث وسيختلفان.
- **جمّع الإخطارات** حين تغير عملية بنودًا كثيرة، حتى تعيد العروض الرسم مرة لكل إجراء مستخدم بدلًا من مرة لكل بند.
- **الاختبار.** اختبر النموذج باختبارات وحدات عادية. واختبر المتحكمات بنموذج حقيقي ومصدر إدخال مزيف. وأبقِ العروض رقيقة بما يكفي لتغطيها بضعة اختبارات طرف إلى طرف.

## استخدامات معروفة

- Smalltalk-80 في Xerox PARC، حيث طُبق النمط أول مرة، وأحفاده مثل VisualWorks.
- إطارا Cocoa وCocoa Touch لدى Apple، اللذان يوثقان متغير MVC الخاص بهما بتوسط المتحكم.
- أطر الويب على جانب الخادم: Ruby on Rails، وASP.NET Core MVC، وSpring Web MVC. ويتبع Django الفصل نفسه لكنه يسمّي متغيره «MTV» (النموذج، والقالب، والعرض).

## أنماط ذات صلة

- [المراقب](../المراقب/): الآلية التي تعرف بها العروض أن النموذج تغير.
- [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/): يستبدل المتحكم بمقدّم يعالج أيضًا منطق العرض ويتحدث إلى العرض عبر واجهة.
- [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/): يستبدل منطق المتحكم والعرض بنموذج عرض قابل للربط، للأطر ذات ربط البيانات.
- [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/): يستبدل النماذج القابلة للتغيير والمراقبين بحالة غير قابلة للتغيير، ورسائل، ودالة تحديث نقية.
- [العرض والتجريد والتحكم](../العرض-والتجريد-والتحكم/): ينظم الواجهة هرمية من الوكلاء المتعاونين، لكلٍّ منهم عرضه وتحكمه.
- [المتحكم الأمامي](../المتحكم-الأمامي/) و[متحكم الصفحة](../متحكم-الصفحة/): أنماط متحكم المدخلات وراء Web MVC.
- [عرض القالب](../عرض-القالب/): الطريقة المعتادة لعرض عرض Web MVC.
- [فصل الاهتمامات](../فصل-الاهتمامات/): المبدأ الذي يطبقه MVC على البرمجيات التفاعلية.

## المراجع وقراءات إضافية

- Trygve Reenskaug، «Thing-Model-View-Editor: an Example from a planningsystem» و«Models-Views-Controllers»، ملاحظات تقنية من Xerox PARC، 1979. الأوصاف الأصلية.
- Glenn E. Krasner وStephen T. Pope، «A Cookbook for Using the Model-View-Controller User Interface Paradigm in Smalltalk-80»، *Journal of Object-Oriented Programming*، المجلد 1، العدد 3، 1988.
- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1+A+System+of+Patterns-p-9780471958697>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يستخدم القسم 1.2 نمط MVC لتقديم Observer وComposite وStrategy.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. <https://martinfowler.com/eaaCatalog/modelViewController.html>
- Martin Fowler، «GUI Architectures»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Apple، «Model-View-Controller»، Cocoa Core Competencies (مؤرشف). <https://developer.apple.com/library/archive/documentation/General/Conceptual/DevPedia-CocoaCore/MVC.html>
- Microsoft، «Overview of ASP.NET Core MVC»، Microsoft Learn. <https://learn.microsoft.com/en-us/aspnet/core/mvc/overview>
- ويكيبيديا، «Model–view–controller». <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
