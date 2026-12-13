---
title: समय से पहले ऑप्टिमाइज़ेशन
slug: समय-से-पहले-ऑप्टिमाइज़ेशन
category: anti-patterns
kind: anti-pattern
summary: यह जानने से पहले कि यह मायने रखता है कोड को तेज़, अधिक संक्षिप्त, या अधिक चतुर बनाना, उन प्रदर्शन लाभों के लिए स्पष्टता का व्यापार करना जिन्हें आपने मापा नहीं।
aliases:
  - समय से पहले अनुकूलन
  - अपरिपक्व अनुकूलन
  - बिना मापे अनुकूलन
  - Premature Optimization
  - Optimizing Without Measuring
tags:
  - performance
  - simplicity
  - maintainability
  - profiling
related:
  - इसे-सरल-रखें
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
  - n1-क्वेरी-समस्या
  - मेमोइज़ेशन
  - कैश-असाइड
  - गोल्ड-प्लेटिंग
  - एप्लिकेशन-मेट्रिक्स
  - गोल्डन-हैमर
---
# समय से पहले ऑप्टिमाइज़ेशन

## सारांश

premature optimization यह जानने से पहले कि प्रदर्शन समस्याएँ कहाँ हैं प्रदर्शन पर डिज़ाइन प्रयास और कोड जटिलता खर्च करना है। यह hand-rolled caches, bit-twiddling, object pools, denormalized data, और चतुर data संरचनाओं के रूप में उस कोड में दिखता है जो कभी धीमा नहीं था, जबकि वास्तविक बाधा कहीं और अछूती बैठी है। वाक्यांश Donald Knuth के 1974 के पत्र से आता है, और पूरा वाक्य नारे से अधिक संतुलित है: “हमें छोटी दक्षताओं के बारे में भूल जाना चाहिए, मान लीजिए लगभग 97% समय: premature optimization सभी बुराइयों की जड़ है। फिर भी हमें उस महत्वपूर्ण 3% में अपने अवसर नहीं छोड़ने चाहिए।” anti-pattern लापता माप है, अनुकूलन नहीं।

## अन्य नाम

बिना मापे अनुकूलन (optimizing without measuring), सूक्ष्म-अनुकूलन (micro-optimization), “गति अपने लिए”। आप ब्रिटिश वर्तनी, *premature optimisation*, भी देखेंगे। Michael A. Jackson के program अनुकूलन के नियम इसे स्पष्ट रूप से कहते हैं: इसे न करें, और (केवल विशेषज्ञों के लिए) इसे अभी न करें।

## लक्षण

- **बिना benchmark के चतुर कोड।** division के बजाय bit shifts, हाथ से loop unrolling, या हाथ से लिखी parsing, और कोई profile या परीक्षण नहीं जो दिखाए कि सादा संस्करण बहुत धीमा था।
- **बिना hit rate के caches।** एक [मेमोइज़ेशन](../मेमोइज़ेशन/) परत या in-process cache जिसे किसी ने मापा नहीं, बिना invalidation कहानी और बिना मेट्रिक के जो दिखाए कि यह मदद करता है।
- **garbage-collected भाषाओं में object pools और buffer पुन: उपयोग** उन objects के लिए जिन्हें आवंटित करना सस्ता है, microseconds बचाने के लिए जीवनचक्र bugs जोड़ते हुए।
- **“गति के लिए” denormalized data** कुछ हज़ार पंक्तियों वाले एक सिस्टम में, जिसे अब सुसंगत रहने के लिए synchronization तर्क चाहिए।
- **डिज़ाइन चर्चाएँ जो प्रदर्शन से शुरू होती हैं।** एक नई feature के बारे में पहला प्रश्न “लेकिन क्या यह तेज़ है?” है बजाय “क्या यह सही है, और क्या किसी को इसकी ज़रूरत है?”
- **“इस तरह तेज़” जैसी टिप्पणियाँ।** बिना संख्या के गति के दावे।
- **धीमे pages जिनका अनुकूलित कोड हिस्सा नहीं।** checkout में तीन सेकंड लगते हैं, और टीम का सावधानी से tuned function उसमें से दो milliseconds के लिए ज़िम्मेदार है।

## कारण

- **प्रदर्शन के बारे में अंतर्ज्ञान अविश्वसनीय है।** Rob Pike के programming नियम इस अवलोकन से खुलते हैं कि आप नहीं बता सकते कि एक program अपना समय कहाँ बिताएगा, क्योंकि बाधाएँ आश्चर्यजनक जगहों पर होती हैं। एक profiler के बिना, लोग उसे अनुकूलित करते हैं जो महँगा दिखता है, जो है उसे नहीं।
- **अनुकूलन मज़ेदार और दृश्य है।** microseconds कम करना एक स्पष्ट स्कोर के साथ एक संतोषजनक पहेली है, एक domain model स्पष्ट करने से अधिक तुरंत पुरस्कृत।
- **अन्य contexts से आदतें।** embedded C, game engines, या high-frequency trading में मायने रखने वाली तकनीकें एक web सर्विस में ले जाई जाती हैं जहाँ database round trip सब पर हावी है।
- **भविष्य के पैमाने का डर।** “क्या होगा अगर हमारे पास दस लाख users हों?” एक ऐसे भार के लिए जटिलता की ओर ले जाता है जो शायद कभी न आए, [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) का प्रदर्शन रूप।
- **कोई माप उपकरण नहीं।** अगर आप production को आसानी से profile या trace नहीं कर सकते, तो हर प्रदर्शन निर्णय एक अनुमान है।
- **Knuth को उलटा पढ़ना।** कुछ टीमें “premature optimization बुरा है” को प्रदर्शन को पूरी तरह अनदेखा करने की अनुमति मानती हैं, जो विपरीत समस्या बनाता है।

## परिणाम

- **बिना लाभ के कठिन कोड।** चतुर कोड पढ़ना, समीक्षा करना, और बदलना कठिन है। लागत हर बार चुकाई जाती है जब कोई इसे छूता है; गति लाभ शून्य हो सकता है।
- **नए bugs।** caches पुराना data देते हैं, pools लीक करते हैं या उन objects का पुन: उपयोग करते हैं जो अभी भी संदर्भित थे, और हाथ की चालें किनारे के मामलों (ऋणात्मक संख्याएँ, Unicode, overflow) पर टूटती हैं।
- **वास्तविक बाधा बच जाती है।** microseconds तक चलने वाले एक function पर खर्च किया प्रयास सेकंडों तक चलने वाली query पर खर्च नहीं किया प्रयास है।
- **lock-in डिज़ाइन।** denormalized tables या custom binary formats जैसे संरचनात्मक अनुकूलन आवश्यकताएँ बदलने पर उलटना महँगे हैं।
- **भ्रामक आत्मविश्वास।** टीम मानती है कि सिस्टम “पहले से अनुकूलित” है और देखना बंद कर देती है।
- **विपरीत विफलता भी वास्तविक है।** उन निर्णयों में प्रदर्शन को अनदेखा करना जिन्हें बाद में बदलना महँगा है, जैसे data पहुँच patterns, API granularity, और बड़े इनपुट पर algorithmic जटिलता, premature optimization से बचना नहीं है; यह एक डिज़ाइन ग़लती है।

## उदाहरण

एक order इतिहास page धीमा है। एक developer, यह सुनिश्चित कि formatting hot spot है, formatter को एक hand-rolled cache और integer चालों के साथ फिर से लिखता है।

```typescript
interface OrderRow { id: string; customerId: string; placedAt: Date; totalCents: number }
interface LineRow { orderId: string; sku: string; quantity: number }
interface Db {
  ordersFor(customerId: string): Promise<OrderRow[]>;
  linesFor(orderId: string): Promise<LineRow[]>;
}

// "Optimized" money formatting: a cache plus integer arithmetic.
const formatCache = new Map<number, string>();
function formatCents(cents: number): string {
  const hit = formatCache.get(cents);
  if (hit !== undefined) return hit;
  const dollars = (cents / 100) | 0; // truncates toward zero; wraps for very large values
  const rem = cents - dollars * 100;
  const out = "$" + dollars + "." + (rem < 10 ? "0" + rem : rem);
  formatCache.set(cents, out); // grows forever
  return out;
}

export async function orderHistory(db: Db, customerId: string) {
  const orders = await db.ordersFor(customerId);
  const result = [];
  for (const o of orders) {
    const lines = await db.linesFor(o.id); // one query per order
    result.push({ id: o.id, total: formatCents(o.totalCents), itemCount: lines.reduce((n, l) => n + l.quantity, 0) });
  }
  return result;
}
```

formatter में अब तीन bugs हैं: कोई हज़ार विभाजक नहीं, `-5` cents जैसे refunds के लिए ग़लत आउटपुट (यह `$0.0-5` print करता है), और एक cache जो एक लंबे समय तक चलने वाले server में असीमित बढ़ता है। और page तेज़ नहीं है, क्योंकि 200 संख्याओं को format करने में microseconds लगते हैं जबकि loop 201 क्रमिक database queries जारी करता है, [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/)। एक trace पर दस मिनट की नज़र ने इसे दिखा दिया होता।

## रीफ़ैक्टर किया गया समाधान

पहले स्पष्ट संस्करण लिखें, मापें कि समय कहाँ जाता है, और केवल उस भाग को अनुकूलित करें जिसकी ओर माप इशारा करते हैं। फिर माप रखें, एक benchmark या एक production मेट्रिक के रूप में, ताकि अनुकूलन उचित रहे।

```typescript
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatCents = (cents: number): string => usd.format(cents / 100);

interface BatchDb extends Db {
  lineCountsFor(orderIds: string[]): Promise<Map<string, number>>; // one GROUP BY query
}

async function timed<T>(label: string, work: () => Promise<T>, record: (label: string, ms: number) => void): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    record(label, performance.now() - start);
  }
}

export async function orderHistory(db: BatchDb, customerId: string, record: (label: string, ms: number) => void) {
  const orders = await timed("orders.query", () => db.ordersFor(customerId), record);
  const counts = await timed("lines.query", () => db.lineCountsFor(orders.map((o) => o.id)), record);
  return orders.map((o) => ({
    id: o.id,
    total: formatCents(o.totalCents),
    itemCount: counts.get(o.id) ?? 0,
  }));
}

// Usage: in production, record feeds a histogram; here it logs.
const fakeDb: BatchDb = {
  ordersFor: async () => [{ id: "A-1", customerId: "c-1", placedAt: new Date(), totalCents: -5 }],
  linesFor: async () => [],
  lineCountsFor: async (ids) => new Map(ids.map((id) => [id, 3])),
};
orderHistory(fakeDb, "c-1", (label, ms) => console.log(`${label} ${ms.toFixed(1)}ms`)).then((rows) => console.log(rows));
```

formatter अब एक पंक्ति है, ऋणात्मक, विभाजकों, और locales के लिए सही, और अभी भी इस page पर मायने रखने के लिए बहुत तेज़। वास्तविक सुधार batched query है: 201 के बजाय दो round trips। timing hooks जगह पर रहते हैं, इसलिए अगर page फिर से धीमा होता है, data बताता है कहाँ।

प्रदर्शन के लिए एक कार्य विधि:

1. **एक लक्ष्य निर्धारित करें।** “order इतिहास page 95वें percentile पर 300 ms से कम में उत्तर देता है” कुछ ऐसा है जिसका आप परीक्षण कर सकते हैं। “तेज़” नहीं है।
2. **कुछ भी बदलने से पहले मापें।** यथार्थवादी data पर एक [profiler](https://en.wikipedia.org/wiki/Profiling_(computer_programming)), distributed traces, या [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/) का उपयोग करें।
3. **सबसे बड़ी लागत पहले ठीक करें।** [Amdahl's law](https://en.wikipedia.org/wiki/Amdahl%27s_law) कहता है कि समय का 1 प्रतिशत लेने वाले एक भाग को तेज़ करना कभी 1 प्रतिशत से अधिक नहीं बचा सकता।
4. **चालों पर संरचनात्मक सुधारों को प्राथमिकता दें।** कम round trips, बेहतर indexes, सही algorithm, या [कैश-असाइड](../कैश-असाइड/) के साथ सही परत पर caching आमतौर पर सूक्ष्म-अनुकूलनों को हराते हैं।
5. **फिर से मापें,** और एक benchmark या alert रखें ताकि प्रतिगमन पकड़े जाएँ।
6. **बाक़ी को स्पष्ट छोड़ें।** जो कोड hot path पर नहीं है उसे पाठक के लिए अनुकूलित किया जाना चाहिए।

## कब उपयोग करें

जल्दी अनुकूलन कभी-कभी सही है, क्योंकि “महत्वपूर्ण 3%” पहले से ज्ञात है:

- **ज्ञात बड़े इनपुट पर एल्गोरिदमिक जटिलता।** एक डेटासेट के लिए जिसमें आप जानते हैं कि लाखों रिकॉर्ड होंगे O(n²) पर एक O(n log n) दृष्टिकोण चुनना डिज़ाइन है, समय से पहले अनुकूलन नहीं।
- **निर्णय जिन्हें उलटना महँगा है।** डेटा पहुँच पैटर्न, एपीआई ग्रैन्युलैरिटी, स्टोरेज लेआउट, और नेटवर्क टोपोलॉजी को बाद में बदलना कठिन है; प्रदर्शन के बारे में थोड़ा प्रारंभिक विचार सस्ता बीमा है।
- **प्रदर्शन ही उत्पाद है।** गेम इंजन, ट्रेडिंग सिस्टम, डेटाबेस, कंपाइलर, और रीयल-टाइम नियंत्रण सिस्टमों की पहले दिन से प्रदर्शन आवश्यकताएँ हैं, और वहाँ टीमें लगातार प्रोफ़ाइल करती हैं।
- **कठोर संसाधन सीमाएँ।** एम्बेडेड उपकरण, मोबाइल बैटरी बजट, या सर्वरलेस लागत सीमाएँ दक्षता को एक कार्यात्मक आवश्यकता बनाती हैं।
- **पिछले सिस्टमों से ज्ञात हॉट पथ।** अगर आपने पहले उसी वर्कलोड को मापा है, तो आप अनुमान नहीं लगा रहे।

## कब उपयोग न करें

- **जब आपके पास कोई माप नहीं।** कोई profile नहीं, कोई trace नहीं, कोई benchmark नहीं: कोई अनुकूलन नहीं।
- **जब कोड hot path पर नहीं है।** configuration loading, admin screens, और एक-बार की scripts शायद ही कभी चतुर कोड के लायक हैं।
- **जब अनुकूलन शुद्धता या स्पष्टता को हानि पहुँचाता है** और लाभ छोटा या अज्ञात है।
- **जब आवश्यकताएँ अभी भी चल रही हैं।** अनुकूलित संरचनाएँ बदलाव को उस क्षण महँगा बनाती हैं जब बदलाव की सबसे अधिक संभावना है।
- **जब एक सरल संरचनात्मक सुधार मौजूद है।** loop tune करने से पहले queries batch करें, index जोड़ें, या response cache करें।

## संबंधित पैटर्न

- [इसे सरल रखें](../इसे-सरल-रखें/): वह डिफ़ॉल्ट जिसका यह anti-pattern उल्लंघन करता है; सरल कोड को बाद में अनुकूलित करना आसान है, एक बार आप जान लें कहाँ।
- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): ऐसे भार के लिए बनाना जो आपके पास नहीं है वह बनाने का एक विशिष्ट मामला है जिसकी आपको ज़रूरत नहीं।
- [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/): एक सामान्य वास्तविक बाधा जिसे premature सूक्ष्म-अनुकूलन अनदेखा करता है।
- [मेमोइज़ेशन](../मेमोइज़ेशन/) और [कैश-असाइड](../कैश-असाइड/): वैध अनुकूलन जब माप उन्हें उचित ठहराते हैं और invalidation समझा गया है।
- [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/): बिना माँगी features जोड़ना; premature optimization बिना माँगी गति जोड़ना है। दोनों ऐसे मूल्य पर प्रयास खर्च करते हैं जिसकी किसी ने माँग नहीं की।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): वे माप जो एक अनुमान को एक निर्णय में बदलते हैं।
- [गोल्डन हैमर](../गोल्डन-हैमर/): एक पसंदीदा प्रदर्शन तकनीक की ओर जाना चाहे समस्या इसकी माँग करे या नहीं।

## संदर्भ और आगे पढ़ने के लिए

- Donald E. Knuth, “Structured Programming with go to Statements”, *ACM Computing Surveys*, 6(4), 1974। “premature optimization” उद्धरण का स्रोत, इस चर्चा में कि कब दक्षता मायने रखती है। <https://doi.org/10.1145/356635.356640>
- Rob Pike, “Notes on Programming in C”, 1989। tuning से पहले मापने के बारे में उनके नियम शामिल हैं।
- Michael A. Jackson, *Principles of Program Design*, Academic Press, 1975। “अनुकूलन के नियमों” का स्रोत।
- Jon Bentley, *Programming Pearls*, दूसरा संस्करण, Addison-Wesley, 1999। माप और बेहतर algorithms द्वारा संचालित व्यावहारिक प्रदर्शन काम।
- Brendan Gregg, *Systems Performance: Enterprise and the Cloud*, दूसरा संस्करण, Addison-Wesley, 2020। वास्तविक बाधाएँ खोजने की पद्धतियाँ।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। refactoring और प्रदर्शन पर चर्चा करता है, और क्यों अच्छी तरह factored कोड tune करना आसान है। <https://refactoring.com/>
- Wikipedia, “Program optimization”। <https://en.wikipedia.org/wiki/Program_optimization>
- Wikipedia, “Amdahl's law”। <https://en.wikipedia.org/wiki/Amdahl%27s_law>
