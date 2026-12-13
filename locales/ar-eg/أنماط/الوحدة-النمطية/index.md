---
title: الوحدة النمطية
slug: الوحدة-النمطية
category: object-oriented-design
kind: pattern
summary: اجمع الحالة والدوال المترابطة خلف وحدة واحدة مسمّاة تكشف واجهة برمجية عامة صغيرة وتُبقي كل ما عداها خاصًا.
aliases:
  - الوحدة النمطية
  - نمط الوحدة
  - الوحدة الكاشفة
  - Module
  - Module Pattern
  - Revealing Module
tags:
  - javascript
  - encapsulation
  - information-hiding
  - code-organization
related:
  - إخفاء-المعلومات
  - المفرد
  - الواجهة
  - حقن-التبعيات
  - التماسك-العالي
  - الاقتران-المنخفض
  - الوحدة-النمطية-ddd
  - الواجهة-المنفصلة
---
# الوحدة النمطية

## ملخص

تحزم الوحدة النمطية الحالة والسلوك المترابطين في وحدة واحدة، وتمنح تلك الوحدة اسمًا، وتقرر صراحةً أي الأجزاء يجوز لبقية البرنامج لمسها. وكل ما لا يُصدَّر يبقى خاصًا، فيعتمد المستدعون على سطح صغير مقصود بدلًا من تفاصيل التطبيق. وفي JavaScript بدأ النمط حيلة إغلاق (دالة تُستدعى فورًا وتعيد كائنًا)؛ واليوم تعطيك وحدات ECMAScript الشيء نفسه ميزةً لغوية، وأسئلة التصميم هي نفسها.

## أسماء أخرى

نمط الوحدة (Module Pattern)؛ والوحدة الكاشفة (Revealing Module)، وهي متغير أشاعه كريستيان هيلمان (Christian Heilmann)، تُعرَّف فيه كل الدوال خاصةً ولا يفعل الكائن المعاد سوى ربط الأسماء العامة بها.

## الغرض

منح قطعة وظيفية متماسكة موطنًا واحدًا مسمّى بحد واضح بين واجهتها العامة وتطبيقها الخاص، حتى تتغير داخليًا دون كسر مستدعيها ودون تلويث النطاق العام.

## المشكلة

تخيّل الواجهة الأمامية للوحة مخزون كُتبت قبل أن يتبنى فريقك أي بنية. يصرّح ملف اسمه `stock.js` بكائن عام `cache`، وطابع زمني عام `lastSync`، ودزينة دوال: `loadStock` و`reserve` و`release` و`formatQuantity` و`syncWithWarehouse`. ويصرّح ملف ثانٍ، كتبه شخص آخر، أيضًا بـ`cache` عامة لصور المنتجات. وحسب ترتيب السكربتات، يكتب أحدهما فوق الآخر بصمت، ويبدأ عرض المخزون بعرض عناوين URL للصور كميات.

وحتى دون تصادم أسماء، لا شيء يمنع صفحة التقارير من كتابة `cache["SKU-1"] = 0` مباشرة «لإصلاح» خلل في العرض. فتختلف الذاكرة المؤقتة الآن مع المستودع، وتُحسب الحجوزات من الخيال، وحين تحاول تحويل الذاكرة المؤقتة إلى `Map` بانتهاء صلاحية، تكتشف أربعة ملفات أخرى تعبث بأحشائها. كل دالة عامة فعليًا، فكل دالة جزء من عقد ضمني لم توافق عليه قط.

ما تحتاجه طريقة لتقول «هذا مكوّن المخزون، وهذه الدوال الثلاث هي طريقة استخدامه، وكل ما عداها ملكي». وذلك الحد هو جوهر [إخفاء المعلومات](https://en.wikipedia.org/wiki/Information_hiding)، ونمط الوحدة النمطية أكثر تعبيراته مباشرة في الشيفرة.

## السياق والقوى المؤثرة

- **فضاءات الأسماء المشتركة تتصادم.** في نطاق عام واحد (سكربتات المتصفح، أو ملف واحد كبير، أو مضيف إضافات)، يمكن لقطعتين من الشيفرة اختيار الاسم نفسه.
- **يتشبث المستدعون بكل ما يستطيعون الوصول إليه.** إن كانت الحالة الداخلية قابلة للوصول، فسيقرؤها أحدهم أو يكتبها، ولا تستطيع تغييرها دون تعقبهم.
- **الأشياء المترابطة تنتمي معًا.** الدوال التي تتشارك الحالة وتتغير للأسباب نفسها أسهل فهمًا جنبًا إلى جنب، وهذا [التماسك العالي](../التماسك-العالي/).
- **الأسطح العامة الصغيرة أرخص في إبقائها مستقرة.** كل اسم مُصدَّر وعد؛ ووعود أقل تعني حرية أكبر لإعادة الهيكلة.
- **حالة مستوى الوحدة مفرد فعليًا.** تُقيَّم الوحدة مرة واحدة لكل برنامج (لكل عالم)، فأي حالة تحملها يتشاركها كل مستورد، وهذا مريح وهو أيضًا مصدر ترابط مخفي وتلوث بين الاختبارات.
- **الاختبارات تريد فواصل.** الوحدة المغلقة بالكامل صعبة الاختبار بمعزل ما لم تصمم تبعياتها لتُمرَّر.

## الحل

أنشئ نطاقًا لا تراه إلا شيفرة الوحدة نفسها، وعرّف حالة الوحدة ومساعداتها داخله، وسلّم العالم الخارجي كائنًا واحدًا (أو مجموعة تصديرات مسمّاة) لا يحتوي إلا ما يُقصد أن يستخدمه المستدعون.

تاريخيًا، لم يكن في JavaScript نطاق وحدة، فاستخدم النمط [إغلاقًا](https://en.wikipedia.org/wiki/Closure_(computer_programming)) داخل [تعبير دالة يُستدعى فورًا](https://en.wikipedia.org/wiki/Immediately_invoked_function_expression) (IIFE):

```typescript
const StockModule = (() => {
  const cache = new Map<string, number>(); // private
  function load(sku: string): number { return cache.get(sku) ?? 0; }
  return { load }; // public
})();
```

منذ ES2015، كل ملف وحدة: التصريحات على المستوى الأعلى خاصة ما لم تُصدَّر، وتُقيَّم الوحدة مرة واحدة مهما كثرت الملفات التي تستوردها. والمشاركون هم:

- **الوحدة**: الوحدة نفسها، باسم (متغير، أو مسار ملف، أو اسم حزمة) ونطاق خاص.
- **الأعضاء الخاصة**: حالة ودوال مساعدة مرئية داخل الوحدة فقط.
- **الواجهة العامة**: الدوال والأنواع والقيم المُصدَّرة؛ الأشياء الوحيدة التي يجوز للمستدعين استخدامها.
- **العملاء**: الشيفرة التي تستورد الوحدة أو تشير إليها ولا تستخدم إلا واجهتها العامة.
- **التبعيات**: وحدات أخرى تستوردها الوحدة، ويُفضل أن تكون قليلة وتشير في اتجاه واحد، ما يحافظ على [الاقتران المنخفض](../الاقتران-المنخفض/).

تُعرَّف الوحدة الجيدة بما تخفيه، كما جادل ديفيد بارناس (David Parnas) عام 1972: ضع كل قرار تصميم يُرجح أن يتغير (صيغة بيانات، أو سياسة تخزين مؤقت، أو واجهة خارجية) داخل وحدة واحدة بالضبط.

## البنية

```mermaid
classDiagram
    class StockModule {
        <<module>>
        -cache: Map
        -inFlight: Map
        -lastSyncAt: number
        -fetchLevels(skus)
        -isStale(sku)
        +getAvailable(sku) Promise~number~
        +reserve(sku, qty) Promise~Reservation~
        +onLowStock(listener) Unsubscribe
    }
    class InventoryPage {
    }
    class CheckoutPage {
    }
    class WarehouseClient {
        <<module>>
        +fetchLevels(skus)
    }
    InventoryPage ..> StockModule : imports public API
    CheckoutPage ..> StockModule : imports public API
    StockModule ..> WarehouseClient : imports
```

تستورد الصفحتان كلتاهما وحدة المخزون ولا تريان إلا `getAvailable` و`reserve` و`onLowStock`. والذاكرة المؤقتة، وخريطة الطلبات الجارية، وقاعدة التقادم خاصة، فتستطيع الوحدة الانتقال من الاستطلاع إلى الأحداث المرسلة من الخادم، أو من `Map` إلى IndexedDB، دون أن تلاحظ أي من الصفحتين. وتعتمد الوحدة بدورها على عميل مستودع عبر الواجهة العامة لذلك العميل.

## مثال

إليك وحدة المخزون وحدةَ ES حديثة في TypeScript. ولاحظ ما لا يُصدَّر: الذاكرة المؤقتة، وإزالة تكرار الطلبات المتزامنة، وسياسة التقادم، وقائمة المستمعين.

```typescript
// stock.ts
import { fetchStockLevels, postReservation } from "./warehouse-client.js";

export interface Reservation {
  id: string;
  sku: string;
  quantity: number;
  expiresAt: Date;
}

export type LowStockListener = (sku: string, available: number) => void;

const STALE_AFTER_MS = 30_000;
const LOW_STOCK_THRESHOLD = 5;

interface CacheEntry { available: number; fetchedAt: number }

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<number>>();
const listeners = new Set<LowStockListener>();

function isStale(entry: CacheEntry | undefined): boolean {
  return !entry || Date.now() - entry.fetchedAt > STALE_AFTER_MS;
}

function store(sku: string, available: number): void {
  cache.set(sku, { available, fetchedAt: Date.now() });
  if (available <= LOW_STOCK_THRESHOLD) {
    for (const listener of listeners) listener(sku, available);
  }
}

async function refresh(sku: string): Promise<number> {
  const pending = inFlight.get(sku);
  if (pending) return pending; // collapse concurrent lookups into one request

  const request = fetchStockLevels([sku])
    .then((levels) => {
      const available = levels[sku] ?? 0;
      store(sku, available);
      return available;
    })
    .finally(() => inFlight.delete(sku));

  inFlight.set(sku, request);
  return request;
}

export async function getAvailable(sku: string): Promise<number> {
  const entry = cache.get(sku);
  return isStale(entry) ? refresh(sku) : entry!.available;
}

export async function reserve(sku: string, quantity: number): Promise<Reservation> {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive integer");
  }
  const reservation = await postReservation({ sku, quantity });
  const current = cache.get(sku);
  if (current) store(sku, current.available - quantity);
  return { ...reservation, expiresAt: new Date(reservation.expiresAt) };
}

export function onLowStock(listener: LowStockListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
```

لا يستورد العملاء إلا ما يحتاجونه، ويرفض المترجم أي محاولة للوصول إلى الأحشاء:

```typescript
// checkout-page.ts
import { getAvailable, reserve, onLowStock } from "./stock.js";

const stopWatching = onLowStock((sku, available) => {
  showBanner(`${sku} is almost gone: only ${available} left`);
});

async function addToCart(sku: string, quantity: number): Promise<void> {
  const available = await getAvailable(sku);
  if (available < quantity) {
    showBanner(`Sorry, only ${available} in stock`);
    return;
  }
  const reservation = await reserve(sku, quantity);
  cart.add({ sku, quantity, reservationId: reservation.id });
}

// import { cache } from "./stock.js";
// error TS2459: Module '"./stock.js"' declares 'cache' locally, but it is not exported.

declare function showBanner(message: string): void;
declare const cart: { add(line: { sku: string; quantity: number; reservationId: string }): void };
```

حالة مستوى الوحدة يتشاركها كل مستورد، وهذا صحيح تمامًا لذاكرة مؤقتة وخاطئ تمامًا للاختبارات التي تحتاج إلى واحدة جديدة. وحين تحتاج إلى عدة نسخ مستقلة، أو تريد حقن عميل المستودع، حوّل الوحدة إلى مصنع يعيد الشكل العام نفسه من إغلاق:

```typescript
// stock-factory.ts
export interface WarehouseClient {
  fetchStockLevels(skus: string[]): Promise<Record<string, number>>;
}

export interface StockService {
  getAvailable(sku: string): Promise<number>;
}

export function createStockService(warehouse: WarehouseClient, staleAfterMs = 30_000): StockService {
  const cache = new Map<string, { available: number; fetchedAt: number }>();

  return {
    async getAvailable(sku) {
      const hit = cache.get(sku);
      if (hit && Date.now() - hit.fetchedAt <= staleAfterMs) return hit.available;
      const levels = await warehouse.fetchStockLevels([sku]);
      const available = levels[sku] ?? 0;
      cache.set(sku, { available, fetchedAt: Date.now() });
      return available;
    },
  };
}

// In a test: a fresh instance with a fake dependency, no network, no shared state.
const service = createStockService({ fetchStockLevels: async () => ({ "SKU-42": 7 }) });
console.log(await service.getAvailable("SKU-42")); // 7
```

شكل المصنع هو نمط الوحدة الكاشفة مع تمرير تبعياتها، وهذا [حقن التبعيات](../حقن-التبعيات/) العادي.

## متى تستخدمه

- حين تملك مجموعة من الدوال والحالة تتغير معًا وتريد تقديمها لبقية الشيفرة شيئًا واحدًا مسمّى.
- حين يُرجح أن تتغير التفاصيل الداخلية (ذاكرة مؤقتة، أو صيغة بيانات، أو سياسة إعادة محاولة، أو عميل طرف ثالث) وتريد مكانًا واحدًا بالضبط لتغييرها.
- حين تتشارك الشيفرة نطاقًا عامًا (سكربتات المتصفح الكلاسيكية، ومضيفات البرمجة النصية المضمّنة، وسكربتات المستخدم) وتحتاج إلى تجنب تصادم الأسماء.
- حين تريد أن تفرض اللغة أو أداة الحزم الحدود: لا يمكن استيراد الأسماء غير المُصدَّرة، ويمكن هز التصديرات غير المستخدمة من الشجرة.
- حين تحتاج إلى خدمة واحدة لكل برنامج، مثل قارئ تهيئة أو سجل مقاييس، ويكون التقييم الوحيد الطبيعي للوحدة أبسط من صنف [المفرد](../المفرد/).

## متى لا تستخدمه

- حين تحتاج إلى نسخ مستقلة كثيرة بحالتها الخاصة. استخدم صنفًا أو دالة مصنع، لا متغيرات على مستوى الوحدة.
- حين ستحمل الوحدة حالة قابلة للتغيير يجب أن تعيد الاختبارات ضبطها بين الحالات. فضّل مصنعًا بتبعيات محقونة، أو أبقِ الوحدة عديمة الحالة.
- حين ترسم حدودًا في نموذج مجال. فذلك [الوحدة النمطية (DDD)](../الوحدة-النمطية-ddd/)، تجميع مفاهيمي لمفاهيم المجال، قد يمتد عبر عدة وحدات شيفرة.
- حين ستكون «الوحدة» كيسًا من المساعدات غير المترابطة (`utils.ts`). فحد الوحدة حول شيفرة غير مترابطة يعطيك اسمًا بلا تماسك.
- حين تلجأ إلى IIFE في شيفرة تعمل أصلًا وحداتِ ES أو CommonJS. فالملف وحدة أصلًا؛ والغلاف يضيف تداخلًا ولا شيء غيره.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| سطح عام واضح؛ ويمكن أن تتغير الأحشاء بحرية | لا يمكن ترقيع الأعضاء الخاصة أو توسيعها من الخارج، حتى حين تتمنى ذلك |
| لا تصادم في الأسماء العامة | حالة مستوى الوحدة يتشاركها كل المستوردين، كمفرد مخفي |
| يشجع التماسك: الشيفرة المترابطة تعيش في مكان واحد | الاستيرادات الموصولة بإحكام تجعل الاستبدال في الاختبارات محرجًا دون مصنع أو محاكاة الوحدات |
| تفرض الأدوات الحدود وتزيل التصديرات غير المستخدمة | الوحدات الصغيرة جدًا الكثيرة تبعثر فكرة واحدة على ملفات كثيرة |
| يحدث التقييم مرة واحدة، وهي طريقة رخيصة لحمل الموارد المشتركة | الاستيرادات الدائرية بين الوحدات قد تكشف روابط نصف مهيأة |

التوتر المحوري بين التغليف والمرونة. كلما أخفت الوحدة أكثر، استطعت تغييرها بحرية أكبر، وقلّت قدرة مستدعيها على تكييفها مع حاجات لم تتوقعها. اجعل الواجهة العامة صغيرة ومقصودة، وضع الحالة التي تختلف لكل مستدعٍ أو لكل اختبار خلف مصنع، وعامل كل تصدير التزامًا.

## ملاحظات التنفيذ

- **فضّل وحدات ES على IIFE.** في TypeScript وJavaScript الحديثة، الملف وحدة. ولا تستخدم شكل IIFE إلا في البيئات التي تشغّل سكربتات عادية.
- **صدّر الأنواع والدوال، لا الحالة القابلة للتغيير.** تصديرات وحدات ES روابط حية، لكن المستوردين لا يستطيعون إعادة إسنادها. صدّر دوالًا تقرأ الحالة وتغيّرها، لا الحالة نفسها أبدًا.
- **احذر الاستيرادات الدائرية.** الدورة بين الوحدات قد تدع وحدة تعمل قبل أن تهيّئ الأخرى روابطها، ما يؤدي إلى `ReferenceError` أو `undefined` عند بدء التشغيل. اكسر الدورات بوحدة ثالثة أو [الواجهة المنفصلة](../الواجهة-المنفصلة/).
- **استخدم ملف البرميل (`index.ts`) عن قصد.** إعادة تصدير الواجهة البرمجية العامة لحزمة من ملف واحد تجعل الحد مرئيًا، لكن البراميل التي تعيد تصدير كل شيء تُبطل الغرض وقد تبطئ أدوات الحزم.
- **افرض الحدود على مستوى الحزمة.** يقيّد حقل `exports` في `package.json` الملفات التي يجوز للغرباء استيرادها، محوّلًا الملفات الداخلية إلى خاصة حقًا.
- **أبقِ الآثار الجانبية خارج تقييم الوحدة.** الوحدة التي تفتح اتصالات أو تقرأ ملفات بمجرد استيرادها صعبة الاختبار وتبطئ بدء التشغيل. صدّر دالة `init` أو مصنعًا بدلًا من ذلك.
- **اختبر عبر الواجهة البرمجية العامة.** إن احتجت إلى تصدير شيء «للاختبارات»، فذلك عادةً علامة على أن الوحدة تريد تمرير تبعية إليها.

## استخدامات معروفة

- وحدات ECMAScript (`import` و`export`)، المعيارية في ES2015 والمدعومة أصلًا في المتصفحات وNode.js.
- CommonJS (`module.exports` و`require`) في Node.js، حيث يغلّف المحمّل كل ملف في نطاق دالة.
- شُحنت jQuery ومكتبات كثيرة من أواخر العقد الأول من الألفية الثالثة على هيئة IIFE يرفق اسمًا واحدًا بالكائن العام.
- أضفت محمّلات Asynchronous Module Definition (AMD) مثل RequireJS الطابع الرسمي على النمط للمتصفحات قبل وجود الوحدات الأصيلة.
- توفّر وحدات Python وحزم Go ووحدات Rust حد العام مقابل الخاص نفسه على مستوى اللغة.

## أنماط ذات صلة

- [إخفاء المعلومات](../إخفاء-المعلومات/): المبدأ الذي يطبّقه نمط الوحدة النمطية؛ توجد الوحدة لإخفاء قرار تصميم.
- [المفرد](../المفرد/): الوحدة ذات الحالة مفرد بحكم الواقع، وعادةً أبسط من صنف بنسخة ساكنة.
- [الواجهة](../الواجهة/): كثيرًا ما تعمل الواجهة البرمجية العامة للوحدة واجهةً مبسّطة فوق عدة مساعدات أو وحدات فرعية داخلية.
- [حقن التبعيات](../حقن-التبعيات/): يأخذ شكل المصنع من الوحدة تبعياته معاملاتٍ، فيجعلها قابلة للاختبار.
- [التماسك العالي](../التماسك-العالي/) و[الاقتران المنخفض](../الاقتران-المنخفض/): الصفتان اللتان تخبرانك أين ترسم حدود الوحدات.
- [الوحدة النمطية (DDD)](../الوحدة-النمطية-ddd/): تجميع لمفاهيم المجال مسمّى باللغة المشتركة؛ قريب في الروح، مختلف في الغرض.
- [الواجهة المنفصلة](../الواجهة-المنفصلة/): تضع واجهة في وحدة وتطبيقها في أخرى، كاسرة دورات التبعية.

## المراجع وقراءات إضافية

- Addy Osmani، *Learning JavaScript Design Patterns*، O'Reilly Media، 2012؛ الطبعة الثانية، 2023. يتناول نمطي الوحدة والوحدة الكاشفة وانتقالهما إلى وحدات ES.
- David L. Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM* 15(12)، 1972. الحجة التأسيسية للوحدات بوصفها وحدات لإخفاء المعلومات. <https://doi.org/10.1145/361598.361623>
- Douglas Crockford، *JavaScript: The Good Parts*، O'Reilly Media، 2008. أشاع الإغلاقات طريقةً للحصول على حالة خاصة في JavaScript.
- MDN Web Docs، «JavaScript modules». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules>
- دليل TypeScript، «Modules». <https://www.typescriptlang.org/docs/handbook/2/modules.html>
- توثيق Node.js، «Modules: Packages»، لحقل `exports`. <https://nodejs.org/api/packages.html>
- ويكيبيديا، «Module pattern». <https://en.wikipedia.org/wiki/Module_pattern>
