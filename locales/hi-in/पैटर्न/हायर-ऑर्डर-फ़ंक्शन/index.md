---
title: हायर-ऑर्डर फ़ंक्शन
slug: हायर-ऑर्डर-फ़ंक्शन
category: functional
kind: pattern
summary: एक फ़ंक्शन जो दूसरे फ़ंक्शनों को arguments के रूप में लेता है या अपने परिणाम के रूप में एक फ़ंक्शन लौटाता है, ताकि व्यवहार को डेटा की तरह इधर-उधर पास और जोड़ा जा सके।
aliases:
  - उच्च-क्रम फ़ंक्शन
  - हायर-ऑर्डर फ़ंक्शन
  - फ़ंक्शनल (गणित में)
  - Higher-Order Function
  - Functional (in mathematics)
tags:
  - functional-programming
  - first-class-functions
  - abstraction
  - reuse
related:
  - स्ट्रैटेजी
  - डेकोरेटर
  - क्लोज़र
  - फ़ंक्शन-कंपोज़िशन
  - पार्शियल-एप्लिकेशन
  - करीइंग
  - फ़ोल्ड
  - कॉलबैक-हेल
---
# हायर-ऑर्डर फ़ंक्शन

## सारांश

एक उच्च-क्रम फ़ंक्शन एक या अधिक फ़ंक्शनों को arguments के रूप में स्वीकार करता है, एक फ़ंक्शन लौटाता है, या दोनों। यह आपको एक गणना का आकार एक बार लिखने देता है (इन items पर लूप करें, इस कॉल को फिर से प्रयास करें, इस ऑपरेशन का समय मापें) और एक जगह छोड़ने देता है जहाँ कॉलर विशिष्ट व्यवहार लगाता है। `map`, `filter`, `reduce`, एक comparator के साथ `sort`, और हर फ़ंक्शन जो दूसरे फ़ंक्शन का एक लिपटा version लौटाता है उच्च-क्रम फ़ंक्शन हैं।

## अन्य नाम

गणित में, एक फ़ंक्शन जो फ़ंक्शनों को मानों पर मैप करता है उसे अक्सर एक फ़ंक्शनल (functional) कहा जाता है, और जो फ़ंक्शनों को फ़ंक्शनों पर मैप करता है उसे एक ऑपरेटर (operator)। इनमें से किसी को भी एक [फ़ंक्टर](../फ़ंक्टर/) से भ्रमित न करें, जो एक type है जिस पर आप map कर सकते हैं, एक फ़ंक्शन नहीं।

## उद्देश्य

व्यवहार पर उसी तरह abstract करें जैसे साधारण parameters मानों पर abstract करते हैं: एक आवर्ती नियंत्रण संरचना को एक जगह पकड़ें और कॉलरों को बदलने वाला हिस्सा एक फ़ंक्शन के रूप में देने दें।

## समस्या

एक inventory सर्विस को गोदामों में stock के बारे में कई प्रश्नों का उत्तर देना है। कौन से items अपने पुनः ऑर्डर बिंदु से नीचे हैं? कौन से नाशवान हैं और एक सप्ताह के भीतर समाप्त होते हैं? किन आपूर्तिकर्ताओं की डिलीवरी देर से है? हर प्रश्न अपने फ़ंक्शन के रूप में लिखा गया:

```typescript
function itemsBelowReorderPoint(items: StockItem[]): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.onHand < item.reorderPoint) result.push(item);
  }
  return result;
}

function itemsExpiringSoon(items: StockItem[], now: Date): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.expiresAt && item.expiresAt.getTime() - now.getTime() < 7 * 86_400_000) result.push(item);
  }
  return result;
}
// ...a dozen more, each with the same loop and a different "if"
```

लूप, परिणाम array, और push हर बार समान हैं। केवल शर्त भिन्न है। वही दोहराव आपूर्तिकर्ता के API को कॉलों के चारों ओर दिखता है: हर कॉल स्थल का अपना हाथ से बना पुनः प्रयास लूप है थोड़ी अलग देरी के साथ, और उनमें से केवल कुछ बीता समय log करते हैं। जब कोई एक पुनः प्रयास लूप में एक bug ठीक करता है, तो बाक़ी सात उसे रखते हैं।

दोहराया हिस्सा एक नियंत्रण संरचना है, और प्रथम-श्रेणी फ़ंक्शनों के बिना अधिकांश भाषाएँ आपको उसमें एक छेद वाली नियंत्रण संरचना का नाम रखने का कोई तरीक़ा नहीं देतीं। TypeScript देता है।

## संदर्भ और प्रभावी कारक

- **नियंत्रण संरचनाएँ दोहराती हैं।** पुनरावृत्ति, छानना, संचय, पुनः प्रयास, caching, समय मापना, और एक लेन-देन में लपेटना एक codebase में केवल आंतरिक चरण बदलते हुए आवर्ती होते हैं।
- **TypeScript में फ़ंक्शन मान हैं।** उन्हें संख्याओं या objects की तरह संग्रहीत, पास, और लौटाया जा सकता है, एक गुण जिसे [first-class functions](https://en.wikipedia.org/wiki/First-class_function) कहा जाता है।
- **कॉलर विशिष्टताएँ जानते हैं; libraries संरचना जानती हैं।** पुनः प्रयास सहायक को आपूर्तिकर्ताओं के बारे में नहीं जानना चाहिए, और आपूर्तिकर्ता client को पुनः प्रयास फिर से लागू नहीं करने चाहिए।
- **अप्रत्यक्षता पठनीयता की लागत है।** एक argument के रूप में पास किया हर फ़ंक्शन एक छलाँग है जिसका पाठक को पीछा करना है। तीन nested callbacks एक लूप से पढ़ने में कठिन हैं।
- **types सटीक रहने चाहिए।** एक उच्च-क्रम सहायक जो types को `any` में मिटाता है दोहराव को मूक bugs से बदलता है।

## समाधान

एक फ़ंक्शन लिखें जिसके parameters में फ़ंक्शन शामिल हों, या जिसका परिणाम एक फ़ंक्शन हो। उच्च-क्रम फ़ंक्शन निश्चित संरचना का स्वामी है; फ़ंक्शन argument परिवर्तनशील चरण देता है।

दो रूप लगभग हर उपयोग को शामिल करते हैं:

- **फ़ंक्शन जो फ़ंक्शन लेते हैं।** `filter(items, predicate)`, `map(items, transform)`, `reduce(items, step, initial)` (एक [फ़ोल्ड](../फ़ोल्ड/)), `sort(compare)`, एक handler के साथ इवेंट subscription, और `withTransaction(db, work)`। कॉलर व्यवहार देता है; उच्च-क्रम फ़ंक्शन तय करता है कि उसे कब और कितनी बार कॉल करना है।
- **फ़ंक्शन जो फ़ंक्शन लौटाते हैं।** `withRetry(fn)`, `memoize(fn)`, `debounce(fn, ms)`, और `isOlderThan(days)` जैसी factories जो कॉन्फ़िगरेशन से एक predicate बनाती हैं। लौटाया फ़ंक्शन आमतौर पर अपना कॉन्फ़िगरेशन एक [क्लोज़र](../क्लोज़र/) के ज़रिए याद रखता है।

प्रतिभागी हैं:

- **उच्च-क्रम फ़ंक्शन**: पुनः उपयोग योग्य संरचना लागू करता है और उस फ़ंक्शन का type घोषित करता है जिसकी वह अपेक्षा करता है या लौटाता है।
- **फ़ंक्शन argument** (अक्सर एक callback या, क्रमबद्ध करने में, एक comparator कहा जाता है): परिवर्तनशील चरण लागू करता है और कुछ नहीं।
- **लौटाया फ़ंक्शन**: एक नया फ़ंक्शन जो इनपुट को लपेटता या विशेषीकृत करता है, उसी या एक संबंधित signature के साथ।
- **कॉलर**: फ़ंक्शन argument चुनता है और परिणाम का उपयोग करता है।

एक उपयोगी परीक्षण: अगर आपने फ़ंक्शन argument हटा दिया, तो क्या बचा हुआ एक नाम वाला पुनः उपयोग योग्य विचार होगा? `retry`, `filter`, और `time` पास होते हैं। एक “सहायक” जो तीन callbacks लेता है और उन्हें क्रम में कॉल करता है आमतौर पर नहीं।

## संरचना

```mermaid
flowchart LR
    Caller -- "items, predicate" --> Filter["filter (higher-order)"]
    Filter -- "calls once per item" --> Pred["predicate (function argument)"]
    Pred -- "boolean" --> Filter
    Filter -- "matching items" --> Caller
    Caller -- "fetchQuote" --> Retry["withRetry (higher-order)"]
    Retry -- "returns" --> Wrapped["retryingFetchQuote (new function)"]
```

ऊपरी आधा एक उच्च-क्रम फ़ंक्शन दिखाता है जो एक फ़ंक्शन लेता है: `filter` लूप चलाता है और हर item के लिए predicate कॉल करता है। निचला आधा एक दिखाता है जो एक फ़ंक्शन लौटाता है: `withRetry` `fetchQuote` प्राप्त करता है और उसी signature के साथ एक नया फ़ंक्शन वापस सौंपता है जो पुनः प्रयास व्यवहार जोड़ता है। दोनों मामलों में कॉलर कभी संरचना फिर से नहीं लिखता।

## उदाहरण

inventory प्रश्न छोटे, नामित predicates के साथ `filter` के एक कॉल में सिमट जाते हैं। predicate factories स्वयं उच्च-क्रम हैं: वे कॉन्फ़िगरेशन लेती हैं और एक फ़ंक्शन लौटाती हैं।

```typescript
interface StockItem {
  readonly sku: string;
  readonly warehouse: string;
  readonly onHand: number;
  readonly reorderPoint: number;
  readonly expiresAt?: Date;
  readonly supplierId: string;
}

type Predicate<T> = (value: T) => boolean;

const belowReorderPoint: Predicate<StockItem> = (item) => item.onHand < item.reorderPoint;

const expiresWithin =
  (days: number, now: Date): Predicate<StockItem> =>
  (item) =>
    item.expiresAt !== undefined && item.expiresAt.getTime() - now.getTime() < days * 86_400_000;

const inWarehouse =
  (code: string): Predicate<StockItem> =>
  (item) =>
    item.warehouse === code;

// Higher-order combinators that build predicates from predicates.
const allOf =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (value) =>
    predicates.every((p) => p(value));

const not =
  <T>(predicate: Predicate<T>): Predicate<T> =>
  (value) =>
    !predicate(value);
```

प्रश्न अब वैसे पढ़ते हैं जैसे व्यवसाय ने उन्हें पूछा:

```typescript
const stock: StockItem[] = await loadStock();
const now = new Date();

const reorderInDenver = stock.filter(allOf(belowReorderPoint, inWarehouse("DEN-1")));
const clearanceCandidates = stock.filter(allOf(expiresWithin(7, now), not(belowReorderPoint)));
const unitsBySupplier = stock.reduce<Map<string, number>>(
  (totals, item) => totals.set(item.supplierId, (totals.get(item.supplierId) ?? 0) + item.onHand),
  new Map(),
);

declare function loadStock(): Promise<StockItem[]>;
```

समस्या का दूसरा आधा, दोहराए पुनः प्रयास loops, को एक ऐसे फ़ंक्शन की ज़रूरत है जो एक फ़ंक्शन लौटाता है। `withRetry` कोई भी async फ़ंक्शन लेता है और उसी parameter और return types वाला एक वापस देता है:

```typescript
interface RetryOptions {
  attempts: number;
  baseDelayMs: number;
  shouldRetry?: (error: unknown) => boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function withRetry<Args extends unknown[], R>(
  fn: (...args: Args) => Promise<R>,
  { attempts, baseDelayMs, shouldRetry = () => true }: RetryOptions,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await fn(...args);
      } catch (error) {
        lastError = error;
        if (attempt === attempts || !shouldRetry(error)) break;
        await sleep(baseDelayMs * 2 ** (attempt - 1));
      }
    }
    throw lastError;
  };
}

export function withTiming<Args extends unknown[], R>(
  name: string,
  fn: (...args: Args) => Promise<R>,
  record: (name: string, ms: number) => void,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    const started = performance.now();
    try {
      return await fn(...args);
    } finally {
      record(name, performance.now() - started);
    }
  };
}
```

लपेटना अब प्रति चिंता एक पंक्ति है, और types आगे बहते हैं: `getQuote` अभी भी एक आपूर्तिकर्ता ID और एक SKU सूची लेता है और अभी भी एक `Promise<SupplierQuote>` लौटाता है।

```typescript
interface SupplierQuote { supplierId: string; unitCostCents: Record<string, number>; leadTimeDays: number }

async function fetchQuote(supplierId: string, skus: readonly string[]): Promise<SupplierQuote> {
  const response = await fetch(`https://suppliers.example.com/${supplierId}/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) throw new Error(`quote request failed: ${response.status}`);
  return (await response.json()) as SupplierQuote;
}

const getQuote = withTiming(
  "supplier.quote",
  withRetry(fetchQuote, { attempts: 3, baseDelayMs: 200 }),
  (name, ms) => console.info(`${name} took ${ms.toFixed(0)} ms`),
);

const quote = await getQuote("SUP-42", reorderInDenver.map((item) => item.sku));
```

generic signatures मायने रखते हैं। एक rest parameter के साथ `Args extends unknown[]` लिपटे फ़ंक्शन की parameter सूची को संरक्षित करता है, इसलिए ग़लत argument type पास करने वाले एक कॉलर को एक runtime आश्चर्य के बजाय कॉल स्थल पर एक compile त्रुटि मिलती है।

## कब उपयोग करें

- कई फ़ंक्शन एक लूप, traversal, या नियंत्रण प्रवाह साझा करते हैं और केवल एक चरण में भिन्न होते हैं: `map`, `filter`, `reduce`, `find`, `some`, `every` उपयोग करें, या अपना traversal लिखें।
- आपको हर कॉल स्थल संपादित किए बिना कॉलों के चारों ओर cross-cutting व्यवहार (पुनः प्रयास, समय मापना, caching, प्राधिकरण जाँच, लेन-देन) चाहिए।
- चयन नियम कॉन्फ़िगरेशन से आते हैं और उन्हें run time पर संयोजित छोटे predicates या comparators के रूप में दर्शाया जा सकता है।
- एक library या framework को सही क्षण पर उपयोगकर्ता कोड कॉल करना होगा: इवेंट handlers, middleware, lifecycle hooks, test fixtures।
- एक एकल-method इंटरफ़ेस केवल एक व्यवहार ले जाने के लिए मौजूद है; एक फ़ंक्शन type [स्ट्रैटेजी](../स्ट्रैटेजी/) का हल्का समकक्ष है।

## कब उपयोग न करें

- “परिवर्तनशील चरण” पूरा फ़ंक्शन है। एक ऐसे सहायक को callback पास करना जो उसे कॉल करने के सिवाय कुछ नहीं करता abstraction के बिना अप्रत्यक्षता है।
- asynchronous काम को क्रमबद्ध करने के लिए callbacks कई स्तर गहरे nest होते हैं। वह [कॉलबैक हेल](../कॉलबैक-हेल/) है; इसके बजाय `async`/`await` उपयोग करें।
- व्यवहार को कई संबंधित ऑपरेशन, अपनी स्थिति, या एक पहचान चाहिए जिसे आप जाँच सकें। एक इंटरफ़ेस लागू करने वाला एक object (एक क्लासिक Strategy या [डेकोरेटर](../डेकोरेटर/)) ढीले फ़ंक्शनों के एक बंडल से स्पष्ट है।
- एक सादा लूप स्पष्ट है। एक जल्दी `break` और दो accumulators वाला एक `for` लूप अक्सर एक tuple बनाने वाले `reduce` से बेहतर पढ़ता है।
- प्रदर्शन-महत्वपूर्ण आंतरिक loops जहाँ profiling दिखाती है कि कॉल ओवरहेड या श्रृंखलित `map` और `filter` से मध्यवर्ती arrays मायने रखते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दोहराई नियंत्रण संरचनाएँ हटाता है; सुधार एक जगह आते हैं | अप्रत्यक्षता जोड़ता है: चलने वाला कोड अंदर पास किया जाता है, inline नहीं लिखा जाता |
| व्यवहार को run time पर कॉन्फ़िगर और संयोजित किया जा सकता है | stack traces अनाम arrow फ़ंक्शन और wrapper frames दिखाते हैं |
| छोटे predicates और transforms का नाम रखना और टेस्ट करना आसान है | अति उपयोग घनी, चतुर श्रृंखलाएँ उत्पन्न करता है जिन्हें कुछ ही साथी पढ़ सकते हैं |
| wrappers कॉल स्थलों को छुए बिना cross-cutting चिंताएँ जोड़ते हैं | wrappers की generic typing पेचीदा है और सूक्ष्म रूप से ग़लत होना आसान है |
| JavaScript arrays और promises की अंतर्निहित शब्दावली से मेल खाता है | श्रृंखलित array methods मध्यवर्ती arrays आवंटित करते हैं |

केंद्रीय तनाव abstraction और स्थानीयता के बीच है। एक उच्च-क्रम फ़ंक्शन आपको एक पैटर्न का नाम रखने और उसका पुनः उपयोग करने देता है, जो एक बड़ी जीत है जब पैटर्न आवर्ती हो और उसके सूक्ष्म किनारे के मामले हों, जैसे पुनः प्रयास। यह तर्क का एक हिस्सा भी नज़र से बाहर ले जाता है, जो एक हानि है जब एक पाठक को एक पंक्ति समझने के लिए पाँच छोटे फ़ंक्शनों के बीच कूदना पड़े। अपने फ़ंक्शन arguments का नाम रखें जब वे व्यावसायिक नियम कूटबद्ध करें, अनाम lambdas छोटे रखें, और निकालना तब रोकें जब abstraction का नाम उस कोड से कम स्पष्ट हो जिसे वह बदलता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **types संरक्षित करें।** wrappers के लिए `Args extends unknown[]` और rest parameters के साथ generics उपयोग करें, और predicate और comparator types को `Predicate<T>` जैसे नाम दें ताकि signatures पठनीय रहें।
- **`this` का ध्यान रखें।** एक method को एक callback के रूप में पास करना (`items.map(service.format)`) उसका `this` binding खोता है। एक arrow फ़ंक्शन या `bind` उपयोग करें, या methods को arrow-फ़ंक्शन properties के रूप में लिखें।
- **अतिरिक्त arguments से सावधान रहें।** `Array.prototype.map` `(value, index, array)` पास करता है। `["1", "2", "3"].map(parseInt)` `[1, NaN, NaN]` लौटाता है क्योंकि `parseInt` index को एक radix के रूप में पढ़ता है। उन callbacks को लपेटें जिनके वैकल्पिक parameters टकरा सकते हैं।
- **जहाँ संभव हो फ़ंक्शन arguments को शुद्ध रखें।** एक शुद्ध transform के साथ `map` पर तर्क करना आसान है; एक डेटाबेस में लिखने वाले transform के साथ `map` भेष में एक लूप है और उसे एक लूप के रूप में लिखा जाना चाहिए।
- **wrapper परतों का नाम रखें।** `withRetry(withTiming(...))` अंदर से बाहर पढ़ता है। wrappers को एक सहायक के साथ संयोजित करें, जैसा [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/) में वर्णित है, या उन्हें एक स्पष्ट क्रमबद्ध सूची में लागू करें।
- **हिस्सों को अलग से टेस्ट करें।** `withRetry` को एक नक़ली फ़ंक्शन के साथ टेस्ट करें जो दो बार विफल होता है फिर सफल होता है, और predicates को मानों के सादे फ़ंक्शनों के रूप में टेस्ट करें।

## ज्ञात उपयोग

- जावास्क्रिप्ट का `Array.prototype.map`, `filter`, `reduce`, `find`, और `sort`, साथ में `Promise.prototype.then`।
- एक्सप्रेस और Koa middleware: फ़ंक्शन जो एक request handler श्रृंखला प्राप्त करते हैं और तय करते हैं कि अगले को कॉल करना है या नहीं और कब।
- रिएक्ट के higher-order components, फ़ंक्शन जो एक component लेते हैं और एक उन्नत component लौटाते हैं, और hooks जो callbacks स्वीकार करते हैं।
- लोडैश और Ramda, libraries जो अधिकतर `debounce`, `throttle`, `memoize`, और `partial` जैसी उच्च-क्रम उपयोगिताओं से बनी हैं।
- जावा का `java.util.stream` API और C# का LINQ, जिन्होंने `map`/`filter`/`reduce` शैली के ऑपरेशन मुख्यधारा की object-oriented भाषाओं में लाए।
- लिस्प का `mapcar` और *Structure and Interpretation of Computer Programs* में कई उच्च-क्रम procedures, जिन्होंने विचार को एक शिक्षण मुख्य आधार बनाया।

## संबंधित पैटर्न

- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक फ़ंक्शन लेने वाला एक उच्च-क्रम फ़ंक्शन इंटरफ़ेस और class के बिना Strategy है।
- [डेकोरेटर](../डेकोरेटर/): एक फ़ंक्शन जो एक फ़ंक्शन को लपेटता और लौटाता है, जैसे `withRetry`, Decorator का फ़ंक्शनल रूप है।
- [क्लोज़र](../क्लोज़र/): लौटाए फ़ंक्शन अपने कॉन्फ़िगरेशन को उस पर close करके याद रखते हैं।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): एक उच्च-क्रम ऑपरेशन जो फ़ंक्शनों को एक pipeline में संयोजित करता है।
- [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/) और [करीइंग](../करीइंग/): सामान्य फ़ंक्शनों से विशेषीकृत फ़ंक्शन उत्पन्न करने की उच्च-क्रम तकनीकें।
- [फ़ोल्ड](../फ़ोल्ड/): सबसे सामान्य उच्च-क्रम traversal; `map` और `filter` दोनों folds के रूप में लिखे जा सकते हैं।
- [कॉलबैक हेल](../कॉलबैक-हेल/): जो होता है जब asynchronous काम को क्रमबद्ध करने के लिए callbacks का उपयोग किया जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Higher-order function”। <https://en.wikipedia.org/wiki/Higher-order_function>
- Harold Abelson और Gerald Jay Sussman, Julie Sussman के साथ, *Structure and Interpretation of Computer Programs*, दूसरा संस्करण, MIT Press, 1996। खंड 1.3, “Formulating Abstractions with Higher-Order Procedures”। <https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- John Hughes, “Why Functional Programming Matters”, *The Computer Journal* 32(2), 1989। तर्क देती है कि उच्च-क्रम फ़ंक्शन और lazy evaluation वह गोंद हैं जो modular programs को संभव बनाते हैं। <https://doi.org/10.1093/comjnl/32.2.98>
- Peter Norvig, “Design Patterns in Dynamic Languages”, 1996। दिखाता है कि प्रथम-श्रेणी फ़ंक्शन कई object-oriented पैटर्नों को कैसे बदलते हैं। <https://norvig.com/design-patterns/>
- Kyle Simpson, *Functional-Light JavaScript*, 2017। <https://github.com/getify/Functional-Light-JS>
- Luis Atencio, *Functional Programming in JavaScript*, Manning, 2016। <https://www.manning.com/books/functional-programming-in-javascript>
- Miran Lipovača, *Learn You a Haskell for Great Good!*, No Starch Press, 2011। अध्याय “Higher-Order Functions”।
- TypeScript Handbook, “More on Functions”। <https://www.typescriptlang.org/docs/handbook/2/functions.html>
- Wikipedia, “Map (higher-order function)” और “Fold (higher-order function)”। <https://en.wikipedia.org/wiki/Map_(higher-order_function)> और <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
