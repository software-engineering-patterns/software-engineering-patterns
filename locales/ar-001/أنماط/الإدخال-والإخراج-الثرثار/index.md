---
title: الإدخال والإخراج الثرثار
slug: الإدخال-والإخراج-الثرثار
category: anti-patterns
kind: anti-pattern
summary: تجري عملية طلبات إدخال وإخراج صغيرة كثيرة (استدعاءات شبكة، أو استعلامات قاعدة بيانات، أو كتابات ملفات) حيث تكفي بضعة طلبات أكبر، فتهيمن الكلفة الثابتة لكل طلب على الوقت الإجمالي.
aliases:
  - الإدخال والإخراج الثرثار
  - الواجهة الثرثارة
  - الثرثرة
  - Chatty I/O
  - Chatty interface
  - Chattiness
tags:
  - performance
  - distributed-systems
  - networking
  - api-design
  - cloud
related:
  - مشكلة-استعلامات-n+1
  - الجلب-الزائد
  - الواجهة-البعيدة
  - كائن-نقل-البيانات
  - الطلب-المجمّع
  - التجميع-في-البوابة
  - واجهات-خلفية-للواجهات-الأمامية
  - الإدخال-والإخراج-المتزامن
---
# الإدخال والإخراج الثرثار

## ملخص

الإدخال والإخراج الثرثار ما يحدث حين يعامل الكود موردًا بعيدًا كأنه ذاكرة محلية: يقرأ أو يكتب قطعة صغيرة واحدة في كل مرة، مجريًا عشرات أو مئات الاستدعاءات إلى خدمة، أو قاعدة بيانات، أو نظام ملفات لإكمال عملية منطقية واحدة. ويحمل كل استدعاء عبئًا ثابتًا (رحلة ذهاب وإياب شبكية، ومعالجة اتصال، وتسلسلًا، ومصادقة، وتحليل طلب، وبحثًا في القرص) كثيرًا ما يكون أكبر من العمل المفيد. وحزّم العمل في طلبات أقل وأخشن فتصبح العملية نفسها أسرع بعدة مرات وتضع حملًا أقل بكثير على الطرف الآخر.

## أسماء أخرى

يأتي الاسم من أنماط الأداء المضادة لـMicrosoft للتطبيقات السحابية في Azure Architecture Center. ويتحدث الناس أيضًا عن «الواجهات الثرثارة» أو «الثرثرة» بين الخدمات. ويطرح *Patterns of Enterprise Application Architecture* لـMartin Fowler النقطة نفسها من جانب التصميم: واجهات الكائنات دقيقة الحبيبات تعمل جيدًا داخل العملية وبشكل سيئ عبر شبكة. و[مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/) أشهر حالة خاصة، محصورة في قاعدة بيانات وحلقة على صفوف مرتبطة.

## الأعراض

- **طلبات كثيرة لكل إجراء مستخدم.** ينتج تحميل صفحة واحد أو استدعاء واجهة برمجية عشرات أو مئات طلبات HTTP أو الاستعلامات الصادرة. وتُظهر التتبعات الموزعة درجًا طويلًا من النطاقات القصيرة.
- **زمن استجابة إجمالي أكبر بكثير من أي استدعاء منفرد.** يستغرق كل استدعاء من 5 إلى 20 ميلي ثانية، ولا يبدو أيٌّ منها بطيئًا، ومع ذلك تستغرق العملية ثوانٍ.
- **واجهات برمجية دقيقة الحبيبات.** تكشف الخدمات نقاط نهاية `getName`، و`getPrice`، و`getStock`، أو طرقًا بعيدة على نمط دوال القراءة، ويجمّع العملاء كائنًا من عدة منها.
- **أداء يتغير مع المسافة الشبكية.** الميزة سريعة في مركز بيانات واحد وبطيئة حين تنتقل تبعية إلى منطقة أخرى أو يكون عميل هاتف على شبكة خلوية.
- **معدلات طلبات عالية على الخدمات اللاحقة بأحجام حمولة منخفضة.** تنطلق حدود المعدل والخنق رغم أن حجم البيانات صغير.
- **كتابات صغيرة كثيرة.** تُكتب السجلات، أو التصديرات، أو الرفعات سطرًا أو سجلًا واحدًا في كل مرة، كلٌّ باستدعاء نظام، أو تفريغ، أو طلب تخزين خاص.

## الأسباب

- **واجهات كائنية التوجه مكشوفة عبر الشبكة.** يبدو كائن بعيد بطرق على نمط الخصائص طبيعيًا للمستدعين ويخفي أن كل خاصية رحلة ذهاب وإياب. وتسرد [مغالطات الحوسبة الموزعة](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) الكلاسيكية «زمن الاستجابة صفر» لسبب وجيه.
- **موارد مطبّعة معكوسة مباشرة في الواجهة البرمجية.** إن كانت بيانات منتج تعيش في خمسة جداول، تنمو للواجهة البرمجية خمس نقاط نهاية ويخيطها العميل معًا.
- **التفكيك إلى خدمات صغيرة كثيرة.** تقسيم نظام إلى خدمات مصغرة دقيقة الحبيبات يحوّل استدعاءات الطرق داخل العملية إلى استدعاءات شبكة. ومأخوذًا بعيدًا بما يكفي، يصبح هذا [الخدمات النانوية](../الخدمات-النانوية/).
- **كود مكتوب لموارد محلية ثم نُقل.** تصبح ذاكرة مؤقتة قائمة على الملفات مخزن كائنات سحابيًا، أو تصبح قاعدة بيانات مضمنة بعيدة، ويبقى نمط الوصول كما هو.
- **كتابات غير مخزنة مؤقتًا.** يُلحق الكود بملف أو كائن سحابي سجلًا واحدًا في كل مرة، أو يكتب كل حدث إلى سجل بعيد منفصلًا.
- **عملاء عامون وحلقات.** تقدم حزمة SDK مشتركة `get(id)` لكن لا `getMany(ids)`، فيكتب كل مستدعٍ حلقة.

## العواقب

- **يتضاعف زمن الاستجابة.** تتراكم الاستدعاءات المتتالية: 60 استدعاءً بـ15 ميلي ثانية لكلٍّ منها نحو ثانية، قبل أي معالجة حقيقية. ويساعد التوازي زمن الاستجابة لكن لا الحمل.
- **حمل على الخوادم والشبكات.** يكلف كل طلب معالجة اتصال، ومصادقة، وتسجيلًا، وتحليلًا لدى المستقبل. والعبء لكل بايت مفيد عالٍ.
- **الخنق والكلفة.** كثيرًا ما تفوتر الخدمات السحابية أو تخنق لكل طلب (لكل معاملة تخزين، لكل استدعاء واجهة برمجية)، فيرفع الوصول الثرثار الفاتورة ويبلغ الحدود.
- **الهشاشة.** كل استدعاء إضافي فرصة أخرى لانتهاء مهلة أو خطأ عابر. والعملية التي تحتاج نجاح 60 استدعاءً تفشل أكثر بكثير من التي تحتاج 2، ما يقود أيضًا حركة [إعادة المحاولة](../إعادة-المحاولة/) أكثر.
- **تجربة سيئة على الروابط عالية زمن الاستجابة.** يعاني عملاء الهواتف وعبر المناطق أكثر، لأن رحلات ذهابهم وإيابهم الأطول.

## مثال

تبني خدمة صفحة منتج في متجر لوحة «يُشترى كثيرًا معًا». تستدعي خدمة الكتالوج لكل SKU (رمز تعريف المخزون) موصى به، ولكل SKU تسأل خدمتي التسعير والمخزون منفصلتين.

```typescript
interface ProductCard {
  sku: string;
  name: string;
  imageUrl: string;
  priceCents: number;
  inStock: boolean;
}

const CATALOG = "https://catalog.internal/api";
const PRICING = "https://pricing.internal/api";
const INVENTORY = "https://inventory.internal/api";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogether(sku: string, region: string): Promise<ProductCard[]> {
  const related = await getJson<string[]>(`${CATALOG}/products/${sku}/related`);
  const cards: ProductCard[] = [];
  for (const relatedSku of related) {
    const name = await getJson<{ value: string }>(`${CATALOG}/products/${relatedSku}/name`);
    const image = await getJson<{ url: string }>(`${CATALOG}/products/${relatedSku}/primary-image`);
    const price = await getJson<{ cents: number }>(`${PRICING}/prices/${relatedSku}?region=${region}`);
    const stock = await getJson<{ available: number }>(`${INVENTORY}/stock/${relatedSku}?region=${region}`);
    cards.push({ sku: relatedSku, name: name.value, imageUrl: image.url, priceCents: price.cents, inStock: stock.available > 0 });
  }
  return cards;
}

// Usage: 12 related products means 1 + 12 * 4 = 49 sequential HTTP calls.
// const panel = await boughtTogether("MUG-01", "us-east");
```

بـ10 ميلي ثوانٍ لكل استدعاء داخل مركز بيانات، تكلف هذه اللوحة نحو نصف ثانية. وانقل خدمة التسعير إلى منطقة أخرى فتكلف ثانيتين. وتعالج خدمة الكتالوج 37 طلبًا لما هو منطقيًا قراءة واحدة، وانتهاء مهلة أي واحد من الاستدعاءات الـ49 يُفشل اللوحة كلها.

يظهر الشكل نفسه في إدخال وإخراج الملفات والتخزين. الكود الذي يمر على 50,000 سجل ويستدعي `appendFile` لكلٍّ منها، أو يكتب كل سجل طلب تخزين سحابي منفصلًا، يدفع استدعاء نظام أو رحلة ذهاب وإياب HTTP لكل سجل بدلًا من كل دفعة.

## الحل بعد إعادة الهيكلة

اجعل كل طلب يحمل عملًا أكثر. على جانب المزوّد، صمّم عمليات خشنة الحبيبات تعيد كل ما يحتاجه المستدعي النموذجي، على نمط [الواجهة البعيدة](../الواجهة-البعيدة/) التي تعيد [كائن نقل البيانات](../كائن-نقل-البيانات/). وعلى جانب المستهلك، اطلب مجموعات من الأشياء بدلًا من واحد في كل مرة، وشغّل الطلبات المستقلة بالتزامن.

```typescript
interface CatalogSummary { sku: string; name: string; imageUrl: string }
interface PriceQuote { sku: string; cents: number }
interface StockLevel { sku: string; available: number }

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(2_000),
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogetherBatched(sku: string, region: string): Promise<ProductCard[]> {
  // The catalog returns related products with their display fields in one response.
  const related = await getJson<CatalogSummary[]>(
    `${CATALOG}/products/${sku}/related?fields=sku,name,imageUrl`,
  );
  if (related.length === 0) return [];
  const skus = related.map((p) => p.sku);

  // Two batch calls, issued in parallel because they are independent.
  const [prices, stock] = await Promise.all([
    postJson<PriceQuote[]>(`${PRICING}/prices:batchGet`, { region, skus }),
    postJson<StockLevel[]>(`${INVENTORY}/stock:batchGet`, { region, skus }),
  ]);
  const priceBySku = new Map(prices.map((p) => [p.sku, p.cents]));
  const stockBySku = new Map(stock.map((s) => [s.sku, s.available]));

  return related
    .filter((p) => priceBySku.has(p.sku)) // do not show products without a price in this region
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      imageUrl: p.imageUrl,
      priceCents: priceBySku.get(p.sku)!,
      inStock: (stockBySku.get(p.sku) ?? 0) > 0,
    }));
}

// Usage: 3 HTTP calls, 2 of them concurrent, regardless of how many products are related.
// const panel = await boughtTogetherBatched("MUG-01", "us-east");
```

تصبح الاستدعاءات الـ49 المتتالية ثلاثة، بمسار حرج من رحلتي ذهاب وإياب. وتحلل كل خدمة لاحقة طلبًا واحدًا بدلًا من دزينة. وتتبع التسمية `:batchGet` عرفًا مستخدمًا في عدة أدلة أسلوب لواجهات برمجية عامة؛ والجزء المهم أن نقطة النهاية تقبل مجموعة من المعرّفات ولها حد أقصى موثق (لنقل، 100 لكل استدعاء)، فيقسّم المستدعون المجموعات الأكبر. انظر [الطلب المجمّع](../الطلب-المجمّع/) لتصميم نقاط النهاية تلك.

لإدخال وإخراج الملفات والتخزين، خزّن مؤقتًا واكتب في كتل:

```typescript
import { createWriteStream } from "node:fs";
import { once } from "node:events";

export async function writeAuditLog(path: string, records: AsyncIterable<{ at: Date; event: string }>): Promise<void> {
  const out = createWriteStream(path, { flags: "a", highWaterMark: 1 << 20 }); // 1 MiB buffer
  for await (const r of records) {
    if (!out.write(`${r.at.toISOString()}\t${r.event}\n`)) await once(out, "drain");
  }
  out.end();
  await once(out, "finish");
}
```

يحوّل تيار بمخزن كبير 50,000 كتابة صغيرة إلى بضع عشرات كبيرة، مع احترام الضغط الخلفي عبر حدث `drain`.

حين يحتاج عملاء مختلفون كثر تركيبات مختلفة من البيانات، أضف طبقة تجري التجميع لهم. ينتشر [التجميع في البوابة](../التجميع-في-البوابة/) إلى الخدمات الخلفية من داخل مركز البيانات، حيث رحلات الذهاب والإياب رخيصة، ويعيد استجابة واحدة لعميل بعيد. وتفعل خدمة [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/) الشيء نفسه لكل نوع عميل. وتساعد ميزات البروتوكول على الهامش: يقلل HTTP keep-alive وتعدد الإرسال في HTTP/2 (RFC 9113) كلفة إعداد الاتصال ويتيحان للطلبات المتزامنة تشارك اتصال واحد، لكنهما لا يزيلان المعالجة لكل طلب على الخادم.

انتبه للخطأ المعاكس. نقطة نهاية خشنة تعيد دائمًا كل حقل وكل مجموعة مرتبطة تصلح الثرثرة بالتسبب في [الجلب الزائد](../الجلب-الزائد/). أعطِ العمليات المجمّعة خيار اختيار حقول أو [الاستجابة الجزئية](../الاستجابة-الجزئية/)، وحجّم الاستجابة الافتراضية بما يستخدمه معظم المستدعين.

## متى تستخدمه

الطلبات دقيقة الحبيبات المتكررة خيار معقول حين:

- **يكون المورد محليًا.** الاستدعاءات داخل عملية واحدة، أو إلى ذاكرة مؤقتة في الذاكرة على المضيف نفسه، تكلف نانوثوانٍ إلى ميكروثوانٍ. والثرثرة لا تؤذي إلا عبر حد بعبء حقيقي.
- **تُحتاج البيانات تدريجيًا ومعظمها لا يُستخدم أبدًا.** عرض شجري تفاعلي يحمّل الأبناء حين تُوسَّع عقدة يتجنب جلب الشجرة كلها مسبقًا.
- **التدفق والتحديثات في الوقت الحقيقي.** إرسال رسائل صغيرة عبر اتصال دائم (WebSocket، أو تيار gRPC) فعال لأن العبء لكل رسالة ضئيل مقارنة بطلب جديد.
- **يهم زمن استجابة العنصر الأول أكثر من الوقت الإجمالي.** قد يجلب العرض التدريجي عن عمد القطعة الأهم أولًا والباقي بعدها.
- **يجب أن تكون الكتابات دائمة واحدة تلو الأخرى.** دفتر مدفوعات يجب أن يقرّ بكل مدخل بعد تخزينه بأمان لا يستطيع التجميع عبر المدخلات دون تغيير ضماناته.

## متى لا تستخدمه

- **عبر شبكات بزمن ذهاب وإياب ذي معنى.** ينبغي أن تكون الاستدعاءات بين الخدمات عبر المناطق أو الأقاليم، وكل ما يصل إلى عميل هاتف، خشنة.
- **حين يفوتر المزوّد أو يخنق لكل طلب.** يكافئ التخزين السحابي، وقواعد البيانات المُدارة، وواجهات الأطراف الثالثة البرمجية استدعاءات أقل وأكبر.
- **داخل الحلقات على المجموعات.** أي حلقة تصدر إدخالًا وإخراجًا لكل عنصر مرشحة لاستدعاء مجمّع.
- **للكتابات التي يمكن تجميعها.** ينبغي أن تُخزَّن السجلات، والمقاييس، وأحداث التحليلات، والتصديرات مؤقتًا وتُرسل دفعات.
- **حين تبني واجهات برمجية عامة أو للشركاء.** الواجهات العامة دقيقة الحبيبات تجبر كل عميل على الثرثرة؛ قدّم موارد وعمليات مجمّعة مشكّلة حول حالات استخدام حقيقية.

## أنماط ذات صلة

- [مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/): الشكل الخاص بقواعد البيانات من الإدخال والإخراج الثرثار الناتج عن تحميل صفوف مرتبطة في حلقة.
- [الجلب الزائد](../الجلب-الزائد/): الإخفاق المعاكس، استرداد أكثر مما تحتاج؛ والإصلاحات الجيدة تتجنب كليهما.
- [الواجهة البعيدة](../الواجهة-البعيدة/) و[كائن نقل البيانات](../كائن-نقل-البيانات/): نمطا Fowler للواجهات البعيدة خشنة الحبيبات.
- [الطلب المجمّع](../الطلب-المجمّع/): تصميم واجهات برمجية للسؤال عن عناصر كثيرة في استدعاء واحد.
- [التجميع في البوابة](../التجميع-في-البوابة/) و[واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): ينقلان الانتشار قريبًا من الخدمات حتى يجري العملاء البعيدون استدعاءً واحدًا.
- [الإدخال والإخراج المتزامن](../الإدخال-والإخراج-المتزامن/): الحجب على كل واحد من استدعاءات كثيرة يضاعف كلفة الثرثرة.
- [الخدمات النانوية](../الخدمات-النانوية/): حدود خدمات دقيقة أكثر من اللازم تجعل التواصل الثرثار حتميًا.

## المراجع وقراءات إضافية

- Microsoft، «Chatty I/O antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Microsoft، «Performance antipatterns for cloud applications»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. الفصل عن استراتيجيات التوزيع ونمطا Remote Facade وData Transfer Object. <https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Ilya Grigorik، *High Performance Browser Networking*، O'Reilly Media، 2013. يشرح زمن الاستجابة، ومصافحات TCP وTLS، ولماذا تهيمن رحلات الذهاب والإياب. <https://hpbn.co/>
- Microsoft، «Gateway Aggregation pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly Media، 2021. يناقش التواصل الثرثار بين الخدمات وكيف تؤثر حدود الخدمات فيه.
- M. Thomson وC. Benfield، محرران، «HTTP/2»، RFC 9113، IETF، 2022. <https://www.rfc-editor.org/rfc/rfc9113>
- Wikipedia، «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
