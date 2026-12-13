---
title: القائمة الافتراضية
slug: القائمة-الافتراضية
category: user-interface
kind: pattern
summary: لا تعرض من قائمة طويلة إلا الصفوف التي داخل منطقة العرض أو قربها، وأعد تدويرها مع تمرير المستخدم، حتى تعتمد كلفة القائمة على حجم النافذة لا على عدد البنود.
aliases:
  - القائمة الافتراضية
  - افتراضية القوائم
  - النوافذ
  - التمرير الافتراضي
  - Virtualized List
  - List Virtualization
  - Windowing
  - Virtual Scrolling
tags:
  - performance
  - rendering
  - dom
  - frontend
related:
  - ترقيم-الصفحات
  - التحميل-الكسول
  - وزن-الذبابة
  - مجمّع-الكائنات
  - شاشة-الهيكل-العظمي
  - التأخير-والخنق
  - التذكّر
---
# القائمة الافتراضية

## ملخص

تحتفظ القائمة الافتراضية بمجموعة البيانات كاملة في الذاكرة لكنها لا تنشئ عناصر واجهة إلا لحفنة الصفوف التي يستطيع المستخدم رؤيتها حاليًا، زائد مخزن صغير. ويعطي عنصر مُباعِد حاوية التمرير ارتفاعها الكامل، فيتصرف شريط التمرير كأن كل صف موجود، ومع تمرير المستخدم، يُعاد تموضع عناصر الصفوف القليلة نفسها وتُعاد تعبئتها ببيانات جديدة. وتكلّف قائمة من 100,000 بند في العرض تقريبًا ما تكلّفه قائمة من 30.

## أسماء أخرى

افتراضية القوائم (List Virtualization)، والنوافذ (Windowing، المصطلح الذي تستخدمه مكتبة react-window)، والتمرير الافتراضي (Virtual Scrolling)، وفي أدوات الواجهة الأصلية، إعادة استخدام الخلايا أو تدويرها (كما في `RecyclerView` في Android و`UITableView` في iOS).

## الغرض

جعل كلفة عرض مجموعة طويلة قابلة للتمرير متناسبة مع ما هو مرئي لا مع حجم المجموعة، مع إبقاء التمرير سلسًا، والذاكرة محدودة، والعرض الأول سريعًا.

## المشكلة

يستخدم فريق مستودع تطبيق ويب لتصفح مخزونه: 48,000 وحدة تخزين (SKU)، كلٌّ منها صف برمز، واسم، وموقع صندوق، وعدد متوفر. تجلب النسخة الأولى الفهرس كاملًا (بضعة ميغابايتات من JSON، مقبولة على شبكة المكتب) وتعرض صف جدول لكل وحدة.

تستغرق الصفحة ثماني ثوانٍ لتصبح قابلة للاستخدام. ويتعثر التمرير. وتجمّد الكتابة في مربع المرشح اللسان ثانية مع كل ضغطة مفتاح، لأن كل تغيير يعيد بناء 48,000 صف. وتستقر الذاكرة عند أكثر من غيغابايت على الأجهزة اللوحية الضعيفة المستخدمة في أرض المستودع، وتُسقط تلك الأجهزة اللسان أحيانًا.

البيانات ليست المشكلة؛ فـ48,000 كائن صغير رخيصة. المشكلة في [نموذج كائنات المستند](https://en.wikipedia.org/wiki/Document_Object_Model) (DOM). كل صف حفنة عناصر، وكل عنصر يكلّف ذاكرة، وحساب أنماط، وتخطيطًا، ويجب أن يأخذها المتصفح كلها في الحسبان مع كل تغيير. وتحذّر Lighthouse، أداة تدقيق الصفحات، من الصفحات التي فيها أكثر من نحو 1,400 عنصر؛ وفي هذه الصفحة نحو 250,000. ومع ذلك لا تُظهر شاشة الجهاز اللوحي إلا 20 صفًا في كل مرة.

## السياق والقوى المؤثرة

- **مجموعة البيانات كبيرة ويجب أن تبدو متصلة.** يمرر المستخدمون، ويمسحون، ويقفزون؛ ولا يريدون النقر على «الصفحة التالية» 480 مرة.
- **عقد DOM مكلفة.** يتدرج الإنشاء، والأنماط، والتخطيط، والرسم، والذاكرة كلها مع عدد العقد.
- **يجب أن يبقى التمرير سلسًا.** ينافس العمل المنجز في معالجات التمرير ميزانية الإطار البالغة 16 ملّي ثانية لشاشة بتردد 60 هرتز.
- **تفترض ميزات المتصفح الأصلية عناصر حقيقية.** لا يرى البحث في الصفحة، وتحديد النص عبر الصفوف، وروابط المرساة، وتنقل قارئ الشاشة إلا ما في DOM.
- **قد تتنوع ارتفاعات الصفوف.** تجعل الارتفاعات الثابتة الحساب تافهًا؛ وتحتاج الارتفاعات المتغيرة قياسًا وتقديرًا.
- **سهولة الوصول.** تحتاج التقنيات المساعدة معرفة الحجم الحقيقي للقائمة وموضع كل صف، مع أن معظم الصفوف غير موجودة.

## الحل

عامل المنطقة المرئية نافذةً تنزلق فوق البيانات. مع كل تمرير أو تغيير حجم، احسب فهارس البنود التي تتقاطع مع منطقة العرض، وأضف بضعة صفوف تجاوز فوقها وتحتها لتغطية التمرير السريع، ولا تعرض إلا تلك. ويُحجّم عنصر مُباعِد طويل فارغ داخل حاوية التمرير بالارتفاع الإجمالي لكل الصفوف، فيبقى طول شريط التمرير وموضعه صادقين. وتُموضع الصفوف المعروضة تموضعًا مطلقًا (عادةً بـ`transform` في CSS) عند الإزاحة التي ستكون فيها لو كان كل صف موجودًا.

المشاركون:

- **حاوية التمرير**: عنصر ثابت الارتفاع يتمرر؛ وتعرّف `scrollTop` وارتفاعه النافذة.
- **المُباعِد**: عنصر فارغ بالارتفاع الإجمالي للقائمة، فتتمرر الحاوية المسافة الصحيحة.
- **حاسب النطاق**: يعيّن إزاحة التمرير وارتفاع منطقة العرض إلى فهرس بداية ونهاية. مع ارتفاعات صفوف ثابتة هو قسمة؛ ومع ارتفاعات متغيرة يستخدم قياسات مخزنة مؤقتًا و[بحثًا ثنائيًا](https://en.wikipedia.org/wiki/Binary_search) فوق الإزاحات التراكمية.
- **مجمّع الصفوف**: مجموعة صغيرة من عناصر الصفوف يُعاد استخدامها لأي بنود ضمن النطاق، بروح [مجمّع الكائنات](../مجمّع-الكائنات/).
- **عارض الصفوف**: يملأ عنصر صف ببيانات بند.

يختلف هذا عن [ترقيم الصفحات](../ترقيم-الصفحات/)، الذي يقسم البيانات إلى صفحات يخطو المستخدم عبرها، وعن التمرير اللانهائي، وهو صيغة من [التحميل الكسول](../التحميل-الكسول/) تُلحق بنودًا أكثر مع اقترابك من النهاية لكنها تبقي كل بند محمّل في DOM. ويتحد الاثنان جيدًا: اجلب الصفحات بكسل، واعرضها افتراضيًا.

## البنية

```mermaid
flowchart TB
    Data["Items in memory (48,000)"] --> Range
    Scroll["scroll / resize events"] --> Frame["requestAnimationFrame"]
    Frame --> Range["Range calculator: start..end + overscan"]
    Range --> Pool["Row pool (about 30 elements)"]
    Pool --> Render["Row renderer fills and positions rows"]
    Render --> Container
    subgraph Container["Scroll container (fixed height)"]
        Spacer["Spacer: height = count x rowHeight"]
    end
```

تُدمج أحداث التمرير وتغيير الحجم في تحديث واحد على الأكثر لكل إطار رسم متحرك. ويحوّل حاسب النطاق إزاحة التمرير إلى شريحة فهارس. ولا ينمو المجمّع إلا حين تحتاج النافذة صفوفًا أكثر مما لديه، وهذا يحدث مرة عند البدء أو عند تغيير الحجم. ويعيّن العارض لكل صف مجمّع بندًا وإزاحة عمودية، داخل المُباعِد الذي يبقي هندسة التمرير صادقة.

## مثال

يعالج هذا التنفيذ الخالي من الأطر صفوفًا ثابتة الارتفاع، ما يغطي الجداول، والسجلات، ومعظم قوائم الإدارة. يدمج أحداث التمرير بـ[requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)، ويراقب حجم الحاوية بـ`ResizeObserver`، ويعيد استخدام عناصر الصفوف، ويكشف الحجم الحقيقي للقائمة للتقنيات المساعدة.

```typescript
export interface VirtualListOptions<T> {
  container: HTMLElement; // must have a fixed height set in CSS
  items: readonly T[];
  rowHeight: number;
  overscan?: number;
  label: string;
  renderRow: (row: HTMLElement, item: T, index: number) => void;
}

export class VirtualList<T> {
  private readonly spacer = document.createElement("div");
  private readonly pool: HTMLElement[] = [];
  private readonly resizeObserver: ResizeObserver;
  private readonly overscan: number;
  private items: readonly T[] = [];
  private viewportHeight: number;
  private frame = 0;

  constructor(private readonly options: VirtualListOptions<T>) {
    const { container } = options;
    this.overscan = options.overscan ?? 6;
    this.viewportHeight = container.clientHeight;

    container.style.overflowY = "auto";
    container.setAttribute("role", "list");
    container.setAttribute("aria-label", options.label);
    this.spacer.style.position = "relative";
    container.replaceChildren(this.spacer);

    container.addEventListener("scroll", this.schedule, { passive: true });
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      this.viewportHeight = entry.contentRect.height;
      this.schedule();
    });
    this.resizeObserver.observe(container);
    this.setItems(options.items);
  }

  setItems(items: readonly T[]): void {
    this.items = items;
    this.spacer.style.height = `${items.length * this.options.rowHeight}px`;
    for (const row of this.pool) delete row.dataset.index; // force refill
    this.render();
  }

  scrollToIndex(index: number): void {
    this.options.container.scrollTop = index * this.options.rowHeight;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.options.container.removeEventListener("scroll", this.schedule);
    this.resizeObserver.disconnect();
  }

  private readonly schedule = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  };

  private range(): { start: number; end: number } {
    const { rowHeight } = this.options;
    const scrollTop = this.options.container.scrollTop;
    const first = Math.floor(scrollTop / rowHeight);
    const visible = Math.ceil(this.viewportHeight / rowHeight);
    return {
      start: Math.max(0, first - this.overscan),
      end: Math.min(this.items.length, first + visible + this.overscan),
    };
  }

  private render(): void {
    const { start, end } = this.range();
    const { rowHeight, renderRow } = this.options;

    while (this.pool.length < end - start) {
      const row = document.createElement("div");
      row.setAttribute("role", "listitem");
      row.style.cssText = `position:absolute;left:0;right:0;height:${rowHeight}px;`;
      this.spacer.append(row);
      this.pool.push(row);
    }

    this.pool.forEach((row, slot) => {
      const index = start + slot;
      if (index >= end) {
        row.hidden = true;
        delete row.dataset.index;
        return;
      }
      row.hidden = false;
      row.style.transform = `translateY(${index * rowHeight}px)`;
      row.setAttribute("aria-posinset", String(index + 1));
      row.setAttribute("aria-setsize", String(this.items.length));
      if (row.dataset.index !== String(index)) {
        renderRow(row, this.items[index] as T, index);
        row.dataset.index = String(index);
      }
    });
  }
}
```

ها هو في شاشة المخزون. يعيد المرشح حساب البنود المطابقة (رخيص، لأنها بيانات عادية) ويسلّمها إلى القائمة، التي لا تعيد عرض إلا الصفوف المرئية. ويُؤجّل مدخل المرشح حتى لا تعيد الكتابة السريعة التصفية مع كل ضغطة مفتاح.

```typescript
interface Sku {
  code: string;
  name: string;
  bin: string;
  onHand: number;
}

function renderSkuRow(row: HTMLElement, sku: Sku): void {
  row.className = sku.onHand === 0 ? "sku-row sku-row--empty" : "sku-row";
  row.replaceChildren(
    ...[sku.code, sku.name, sku.bin, String(sku.onHand)].map((text) => {
      const cell = document.createElement("span");
      cell.textContent = text;
      return cell;
    }),
  );
}

async function mountInventory(): Promise<void> {
  const container = document.querySelector<HTMLElement>("#inventory");
  const filter = document.querySelector<HTMLInputElement>("#sku-filter");
  if (!container || !filter) throw new Error("inventory markup missing");

  const response = await fetch("/api/inventory/skus");
  const all = (await response.json()) as Sku[];

  const list = new VirtualList<Sku>({
    container,
    items: all,
    rowHeight: 36,
    label: "Inventory",
    renderRow: renderSkuRow,
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  filter.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const query = filter.value.trim().toLowerCase();
      const matches = query
        ? all.filter((s) => s.code.toLowerCase().includes(query) || s.name.toLowerCase().includes(query))
        : all;
      list.setItems(matches);
      list.scrollToIndex(0);
    }, 200);
  });
}

void mountInventory();
```

بمنطقة عرض ارتفاعها 720 بكسلًا وصفوف بارتفاع 36 بكسلًا، تبقي القائمة نحو 32 عنصر صف حيًا (20 مرئيًا زائد 6 تجاوز على كل جانب) بغض النظر عن كون المطابقات 48,000 أو 12.

## متى تستخدمه

- لقائمة، أو جدول، أو شبكة، أو سجل قابل للتمرير مئات إلى ملايين البنود، وعرضها كلها بطيء أو شره للذاكرة بشكل قابل للقياس.
- يحتاج المستخدمون تمريرًا متصلًا وقفزات سريعة بدلًا من صفحات منفصلة.
- الصفوف موحدة أو يمكن تقدير ارتفاعاتها جيدًا: الجداول، وسجلات الدردشة، ومتصفحات الملفات، والسجلات، وجداول البيانات.
- تستهدف أجهزة ضعيفة حيث يحد حجم DOM مباشرة ما هو قابل للاستخدام.
- تتحدث القائمة كثيرًا (أسعار حية، وسجلات متدفقة)، فإعادة عرض كل شيء مع كل تغيير ليست خيارًا.

## متى لا تستخدمه

- القائمة قصيرة (بضع مئات من الصفوف البسيطة). تعالج المتصفحات الحديثة ذلك جيدًا، ولا تضيف الافتراضية إلا تعقيدًا.
- يعتمد المستخدمون على البحث في الصفحة، أو الطباعة، أو تحديد النص عبر القائمة كاملة. الصفوف خارج الشاشة غير موجودة، فلا يستطيع المتصفح إيجادها، أو طباعتها، أو تحديدها.
- المحتوى نثر ثابت في الغالب أو مستند يجب أن تفهرسه محركات البحث. استخدم [ترقيم الصفحات](../ترقيم-الصفحات/) أو صفحات معروضة على الخادم.
- للصفوف ارتفاعات متباينة بشدة تعتمد على المحتوى ولا يمكن تقديرها، ودقة موضع التمرير مهمة. فكّر أولًا في `content-visibility: auto` في CSS، الذي يتخطى عمل العرض للمحتوى خارج الشاشة مع إبقائه في DOM.
- عنق الزجاجة الحقيقي جلب البيانات، لا عرضها. أصلح تحميل البيانات بالترقيم أو [التحميل الكسول](../التحميل-الكسول/) بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعتمد كلفة العرض والتحديث على حجم منطقة العرض، لا على عدد البنود | ينكسر البحث في الصفحة، والطباعة، وتحديد النص عبر الصفوف |
| عرض أول سريع وذاكرة محدودة | تحتاج ارتفاعات الصفوف المتغيرة قياسًا، وتقديرًا، وتصحيح تمرير |
| تمرير سلس عبر مجموعات بيانات كبيرة جدًا | قد يُظهر التمرير السريع لفترة وجيزة مناطق فارغة قبل عرض الصفوف |
| يعمل مع البيانات الحية كثيرة التغير | تحتاج سهولة الوصول عملًا صريحًا (حجم المجموعة، والموضع، وإدارة التركيز) |
| يقترن طبيعيًا بجلب البيانات الكسول | تضيع حالة الصف (التركيز، وقيم المدخلات، والرسوم المتحركة) حين يُعاد تدوير الصفوف |

التوتر المحوري بين كلفة العرض والسلوك المدمج في المتصفح. يعطيك المتصفح البحث، والتحديد، وسهولة الوصول، والتركيز، وروابط المرساة مجانًا، طالما كل عنصر موجود. وتشتري الافتراضية الأداء بإزالة معظم العناصر، وكل سلوك مدمج اعتمد عليها يجب الآن إعادة بنائه أو التخلي عنه. اجعل القائمة افتراضية حين تجبرك الأرقام، وحين تفعل، قرر صراحة أي تلك السلوكيات ستعيد تنفيذها (التنقل بلوحة المفاتيح ومواضع قارئ الشاشة، على الأقل) وأيها ستقبل خسارته.

## ملاحظات التنفيذ

- **ادمج عمل التمرير في إطارات الرسم المتحرك.** قراءة `scrollTop` وكتابة التحويلات مرة لكل إطار تبقي التمرير سلسًا؛ وفعل ذلك مع كل حدث تمرير يهدر العمل. وهذا خنق بالإطار، كما يُوصف في [التأخير والخنق](../التأخير-والخنق/).
- **الارتفاعات المتغيرة.** قدّر ارتفاعًا افتراضيًا، وقِس الصفوف بعد عرضها (يعمل `ResizeObserver` لكل صف)، وخزّن الارتفاعات المقاسة، وحافظ على الإزاحات التراكمية حتى تستطيع البحث الثنائي عن أول فهرس مرئي. وحين يختلف قياس عن التقدير فوق منطقة العرض، عدّل `scrollTop` لمنع المحتوى المرئي من القفز.
- **التجاوز.** تخفي بضعة صفوف فوق وتحت الومضات الفارغة أثناء التمرير السريع. والكثير جدًا يلغي الفائدة.
- **مفاتيح مستقرة وحالة معاد تدويرها.** يجب ألا يحتفظ صف معاد تدويره بتركيز البند السابق، أو نص مدخله، أو حالة مربع اختياره، أو حالة توسيعه. احتفظ بتلك الحالة في نموذج بياناتك، بمفتاح هوية البند، واستعدها حين يُعرض الصف.
- **سهولة الوصول.** اكشف العدد الحقيقي وموضع كل صف (`aria-setsize` و`aria-posinset` للقوائم، و`aria-rowcount` و`aria-rowindex` للشبكات)، وأبقِ تركيز لوحة المفاتيح على صف معروض، ومرر البند المركّز إلى النطاق حين يتجاوز المستخدم الحافة بالأسهم.
- **الشبكات والبعدان.** تجعل جداول البيانات الصفوف والأعمدة كليهما افتراضية؛ والحساب نفسه على كل محور.
- **فكّر في `content-visibility` أولًا.** للصفحات الطويلة باعتدال، يدع `content-visibility: auto` في CSS مع `contain-intrinsic-size` المتصفح يتخطى عرض الأقسام خارج الشاشة مع إبقائها قابلة للبحث وسهلة الوصول.
- **اختبر على نطاق واسع.** ولّد 100,000 صف مزيف في التطوير وحلّل على أبطأ جهاز تدعمه.

## استخدامات معروفة

- المكتبتان react-window وreact-virtualized (من تأليف Brian Vaughn) لإطار React، والمكتبة TanStack Virtual، وهي مكتبة بلا رأس تعمل مع React، وSolid، وVue، وSvelte، ومع JavaScript العادية أيضًا.
- `RecyclerView` في Android و`UITableView` و`UICollectionView` في iOS، التي تعيد استخدام الخلايا مع تمرير المستخدم.
- `VirtualizingStackPanel` في Windows Presentation Foundation، المستخدم في عناصر تحكم القوائم افتراضيًا.
- تعرض محررات الكود مثل Visual Studio Code (عبر محرر Monaco) الأسطر المرئية فقط من الملفات الكبيرة جدًا.
- تجعل مكونات شبكات البيانات مثل AG Grid الصفوف والأعمدة كليهما افتراضية.

## أنماط ذات صلة

- [ترقيم الصفحات](../ترقيم-الصفحات/): يقسم البيانات إلى صفحات منفصلة؛ وتحافظ الافتراضية على التمرير المتصل مع تحديد كلفة العرض، ويتحد الاثنان لمجموعات البيانات الكبيرة جدًا على جانب الخادم.
- [التحميل الكسول](../التحميل-الكسول/): يؤجل جلب البيانات أو الأصول حتى تُحتاج؛ وتؤجل الافتراضية العرض. والتمرير اللانهائي تحميل كسول دون افتراضية.
- [وزن الذبابة](../وزن-الذبابة/): يشارك الكائنات لتوفير الذاكرة؛ والصفوف الافتراضية فكرة مماثلة، كائنات ثقيلة قليلة تنوب عن بنود كثيرة.
- [مجمّع الكائنات](../مجمّع-الكائنات/): يعيد مجمّع الصفوف استخدام العناصر المكلفة بدلًا من إنشائها والتخلص منها.
- [شاشة الهيكل العظمي](../شاشة-الهيكل-العظمي/): صفوف نائبة للبنود التي لا تزال بياناتها تُحمّل.
- [التأخير والخنق](../التأخير-والخنق/): يُخنق معالج التمرير إلى إطارات الرسم المتحرك، وتُؤجّل مدخلات المرشحات عادةً.
- [التذكّر](../التذكّر/): يتجنب تخزين الصفوف المعروضة أو الارتفاعات المقاسة مؤقتًا بمفتاح البند العمل المتكرر.

## المراجع وقراءات إضافية

- patterns.dev (Lydia Hallie وAddy Osmani)، «List Virtualization»، في قسم Performance Patterns.
- web.dev، «Virtualize large lists with react-window». <https://web.dev/articles/virtualize-long-lists-react-window>
- web.dev، «How large DOM sizes affect interactivity, and what you can do about it». <https://web.dev/articles/dom-size-and-interactivity>
- web.dev، «content-visibility: the new CSS property that boosts your rendering performance». <https://web.dev/articles/content-visibility>
- Brian Vaughn، مستودع react-window وتوثيقها. <https://github.com/bvaughn/react-window>
- توثيق TanStack Virtual. <https://tanstack.com/virtual/latest>
- MDN Web Docs، «Window: requestAnimationFrame() method». <https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs، «content-visibility». <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility>
- W3C Web Accessibility Initiative، «Feed Pattern»، ARIA Authoring Practices Guide. <https://www.w3.org/WAI/ARIA/apg/patterns/feed/>
