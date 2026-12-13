---
title: लेज़ी इवैल्यूएशन
slug: लेज़ी-इवैल्यूएशन
category: functional
kind: pattern
summary: एक मान की गणना तब तक टालें जब तक किसी को वास्तव में उसकी ज़रूरत न हो, और उसकी गणना अधिकतम एक बार करें, ताकि आप बड़े या अनंत डेटा का वर्णन कर सकें और केवल उस हिस्से के लिए भुगतान करें जिसका आप उपयोग करते हैं।
aliases:
  - आलसी मूल्यांकन
  - लेज़ी इवैल्यूएशन
  - ज़रूरत-पर-कॉल
  - टाला गया मूल्यांकन
  - गैर-सख़्त मूल्यांकन
  - Lazy Evaluation
  - Call-by-need
  - Deferred evaluation
  - Non-strict evaluation
tags:
  - performance
  - streams
  - generators
  - functional-programming
related:
  - मेमोइज़ेशन
  - इटरेटर
  - लेज़ी-इनिशियलाइज़ेशन
  - लेज़ी-लोड
  - फ़ंक्शन-कंपोज़िशन
  - पाइप-और-फ़िल्टर
  - लूप-को-पाइपलाइन-से-बदलें
  - वर्चुअलाइज़्ड-लिस्ट
---
# लेज़ी इवैल्यूएशन

## सारांश

[Lazy evaluation](https://en.wikipedia.org/wiki/Lazy_evaluation) एक expression के मूल्यांकन को तब तक स्थगित करता है जब तक उसके मान की माँग न हो, और फिर परिणाम को cache करता है ताकि उसका मूल्यांकन अधिकतम एक बार हो। यह आपको बड़े, महँगे, या अनंत डेटा का एक उत्पादक लिखने देता है, उसे उन उपभोक्ताओं के साथ संयोजित करने देता है जो केवल वही लेते हैं जिसकी उन्हें ज़रूरत है, और program से केवल वह काम करवाता है जो उपभोक्ता खींचता है। Haskell डिफ़ॉल्ट रूप से आलसी है; TypeScript जैसी सख़्त भाषाओं में आप thunks, iterators, और generators के साथ वही लाभ पाते हैं।

## अन्य नाम

ज़रूरत-पर-कॉल (call-by-need), टाला गया मूल्यांकन (deferred evaluation), गैर-सख़्त मूल्यांकन (non-strict evaluation; सख़्ती से कहें तो, गैर-सख़्ती अर्थविज्ञान है और आलस्य उसका एक कार्यान्वयन)।

## उद्देश्य

एक गणना *क्या* मान उत्पन्न कर सकती है उसे इससे अलग करें कि उनमें से *कितने* की ज़रूरत है, ताकि उत्पादन और चयन स्वतंत्र रूप से लिखे और पुनः उपयोग किए जा सकें, और जिस काम की कभी ज़रूरत नहीं वह कभी न हो।

## समस्या

प्राप्य खाते एक “पीछा सूची” चाहते हैं: अच्छी स्थिति वाले ग्राहकों के लिए पहले 20 अतिदेय invoices, उस क्रम में जिसमें billing API उन्हें लौटाता है। billing API paginated है, प्रति पृष्ठ 200 invoices, और एक बड़े tenant के 400 पृष्ठ हैं।

स्पष्ट कोड उत्सुक है। सभी पृष्ठों को एक array में लाएँ, अतिदेय के लिए छानें, अच्छी स्थिति के लिए छानें (जिसे प्रति invoice एक ग्राहक lookup चाहिए), फिर पहले 20 काटें। एक बड़े tenant पर यह 400 HTTP requests, memory में 80,000 invoices, और हज़ारों ग्राहक lookups है, एक ऐसी सूची उत्पन्न करने के लिए जो दूसरे पृष्ठ के बाद पूरी थी।

इसलिए टीम इसे एक लूप के रूप में फिर से लिखती है: एक पृष्ठ लाएँ, हर invoice जाँचें, ग्राहक खोजें, परिणाम में push करें, 20 पर break करें, अगला पृष्ठ लाएँ। यह अब तेज़ है, लेकिन हर चिंता एक साथ उलझी है। pagination, छानना, ग्राहक जाँच, और सीमा सभी एक 60-पंक्ति फ़ंक्शन में रहते हैं। जब एक और रिपोर्ट को “यूरोपीय ग्राहकों से $10,000 से अधिक के पहले 50 invoices” चाहिए, तो कुछ भी पुनः उपयोग नहीं हो सकता, इसलिए कोई लूप कॉपी करता है और उसे संपादित करता है।

जॉन ह्यूज़ ने “Why Functional Programming Matters” में ठीक इस तनाव का वर्णन किया: उत्सुक मूल्यांकन आपको दक्षता के लिए उत्पादकों और उपभोक्ताओं को मिलाने के लिए मजबूर करता है, जो modularity को नष्ट करता है। आलस्य आपको उन्हें अलग *और* कुशल रखने देता है।

## संदर्भ और प्रभावी कारक

- **modularity छोटे, संयोजन योग्य चरण चाहती है।** “सभी invoices”, “केवल अतिदेय”, “केवल अच्छे ग्राहक”, और “पहले 20” अलग विचार हैं।
- **दक्षता जल्दी समाप्ति चाहती है।** जैसे ही उपभोक्ता के पास पर्याप्त हो, लाना बंद करें।
- **कुछ डेटा असीमित है।** इवेंट streams, बढ़ती देरी के साथ पुनः प्रयास, और ID अनुक्रमों का कोई स्वाभाविक अंत नहीं।
- **कुछ मान महँगे और अक्सर अप्रयुक्त हैं।** एक विस्तृत audit diff, एक बड़ा रिपोर्ट खंड, या एक कॉन्फ़िगरेशन object जिसकी केवल एक कोड पथ को ज़रूरत है।
- **प्रभावों का समय और क्रम मायने रखता है।** दुष्प्रभावों वाली एक भाषा में, मूल्यांकन टालना यह भी टालता है कि प्रभाव कब होते हैं, जो आपको चौंका सकता है।
- **memory दोनों ओर जा सकती है।** आलस्य बड़े मध्यवर्ती collections बनाने से बचता है, लेकिन अमूल्यांकित thunks भी जमा हो सकते हैं और लीक कर सकते हैं।

## समाधान

एक अभी-गणना-न-किए मान को एक *[thunk](https://en.wikipedia.org/wiki/Thunk)* के रूप में दर्शाएँ: एक शून्य-argument फ़ंक्शन और परिणाम के लिए एक slot। thunk को पहली बार बाध्य करना फ़ंक्शन चलाता है और परिणाम संग्रहीत करता है; उसे फिर से बाध्य करना संग्रहीत परिणाम लौटाता है। वह call-by-need है, और यह एक अकेले मान का [मेमोइज़ेशन](../मेमोइज़ेशन/) है।

एक आलसी अनुक्रम को कुछ ऐसा दर्शाएँ जिससे आप एक बार में एक तत्व खींचते हैं। TypeScript में, स्वाभाविक उपकरण [generators](https://en.wikipedia.org/wiki/Generator_(computer_programming)) और iterator protocol हैं: एक generator फ़ंक्शन केवल अपने अगले `yield` तक चलता है, फिर तब तक निलंबित रहता है जब तक उपभोक्ता और न माँगे। async generators उन स्रोतों के लिए वही करते हैं जिन्हें `await` चाहिए, जैसे paginated APIs।

छोटे आलसी चरणों (`map`, `filter`, `take`) से pipelines बनाएँ, जिनमें से हर एक अपने से पहले वाले से खींचता है। अंत में उपभोक्ता पूरी श्रृंखला चलाता है; जब वह खींचना बंद करता है, तो हर चरण रुक जाता है।

प्रतिभागी हैं:

- **Thunk**: एक टाला गया, memoized मान।
- **उत्पादक**: एक generator जो एक मनमाने ढंग से लंबा, संभवतः अनंत, अनुक्रम yield कर सकता है।
- **आलसी transformers**: चरण जो एक iterable लेते हैं और उसे उत्सुकता से उपभोग किए बिना एक iterable लौटाते हैं।
- **उपभोक्ता**: वह कोड जो मान खींचता है (`for...of`, `for await...of`, spread) और तय करता है कि कब रुकना है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Consumer (take 20)
    participant F as filter(goodStanding)
    participant O as filter(overdue)
    participant P as invoicePages
    participant API as Billing API
    C->>F: next()
    F->>O: next()
    O->>P: next()
    P->>API: GET page 1 (only when buffer is empty)
    API-->>P: 200 invoices
    P-->>O: invoice
    O-->>F: overdue invoice
    F-->>C: invoice for good customer
    Note over C,P: repeats until the consumer has 20, then return() closes every stage
```

माँग दाएँ से बाएँ बहती है: उपभोक्ता माँगता है, हर चरण अपने से पहले वाले चरण से माँगता है, और केवल उत्पादक API को छूता है। डेटा एक बार में एक तत्व वापस बहता है। जब उपभोक्ता रुकता है, तो `return()` श्रृंखला में वापस ऊपर प्रसारित होता है ताकि उत्पादक संसाधन छोड़ सके।

## उदाहरण

अकेले टाले गए मानों के लिए एक memoized thunk:

```typescript
class Lazy<T> {
  private state: { forced: false; thunk: () => T } | { forced: true; value: T };

  constructor(thunk: () => T) {
    this.state = { forced: false, thunk };
  }

  get value(): T {
    if (!this.state.forced) {
      this.state = { forced: true, value: this.state.thunk() };
    }
    return this.state.value;
  }

  map<U>(f: (t: T) => U): Lazy<U> {
    return new Lazy(() => f(this.value));
  }
}
```

async अनुक्रमों के लिए पुनः उपयोग योग्य आलसी चरण:

```typescript
async function* filterAsync<T>(source: AsyncIterable<T>, keep: (t: T) => boolean | Promise<boolean>): AsyncGenerator<T> {
  for await (const item of source) {
    if (await keep(item)) yield item;
  }
}

async function* takeAsync<T>(source: AsyncIterable<T>, count: number): AsyncGenerator<T> {
  if (count <= 0) return;
  let taken = 0;
  for await (const item of source) {
    yield item;
    if (++taken >= count) return; // leaving the loop calls source.return()
  }
}

async function toArray<T>(source: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of source) out.push(item);
  return out;
}
```

उत्पादक केवल pagination के बारे में जानता है। यह एक पृष्ठ तब, और केवल तब, लाता है जब उपभोक्ता ने पिछला उपयोग कर लिया हो:

```typescript
interface Invoice { id: string; customerId: string; amountCents: number; dueDate: string; paid: boolean }
interface Page { items: Invoice[]; nextCursor: string | null }

interface BillingApi {
  listInvoices(cursor: string | null): Promise<Page>;
  customerStanding(customerId: string): Promise<"good" | "collections" | "closed">;
}

async function* allInvoices(api: BillingApi): AsyncGenerator<Invoice> {
  let cursor: string | null = null;
  let pages = 0;
  try {
    do {
      const page: Page = await api.listInvoices(cursor);
      pages++;
      yield* page.items;
      cursor = page.nextCursor;
    } while (cursor !== null);
  } finally {
    console.info(`invoice scan stopped after ${pages} page(s)`);
  }
}
```

संयोजन आवश्यकता की तरह पढ़ता है, और हर चरण पुनः उपयोग योग्य है:

```typescript
const isOverdue = (today: string) => (inv: Invoice) => !inv.paid && inv.dueDate < today;

function chaseList(api: BillingApi, today: string, limit = 20): Promise<Invoice[]> {
  const standing = new Map<string, Lazy<Promise<boolean>>>();
  const inGoodStanding = (inv: Invoice): Promise<boolean> => {
    let lazy = standing.get(inv.customerId);
    if (!lazy) {
      lazy = new Lazy(() => api.customerStanding(inv.customerId).then((s) => s === "good"));
      standing.set(inv.customerId, lazy);
    }
    return lazy.value; // looked up once per customer, and only for overdue invoices
  };

  return toArray(takeAsync(filterAsync(filterAsync(allInvoices(api), isOverdue(today)), inGoodStanding), limit));
}

// A different report reuses the same producer with different stages.
async function firstLargeOverdue(api: BillingApi, today: string): Promise<Invoice | undefined> {
  for await (const inv of filterAsync(allInvoices(api), (i) => isOverdue(today)(i) && i.amountCents > 1_000_000)) {
    return inv;
  }
  return undefined;
}
```

बड़े tenant के लिए, `chaseList` आमतौर पर “stopped after 2 page(s)” log करता है। `allInvoices` में कुछ भी सीमा के बारे में नहीं जानता, और `takeAsync` में कुछ भी pagination के बारे में नहीं जानता: generators का आलस्य वह है जो उन्हें सहयोग करने देता है।

## कब उपयोग करें

- एक उपभोक्ता को एक संभावित रूप से बड़े परिणाम का केवल एक prefix चाहिए: पहले N मेल, “क्या कोई item X संतुष्ट करता है”, मिलने तक खोजें।
- स्रोत paginated, streamed, या अनंत है (cursor-आधारित APIs, संदेश streams, ID या तारीख़ अनुक्रम, पुनः प्रयास अनुसूचियाँ)।
- आप मध्यवर्ती arrays को साकार किए बिना छोटे, पुनः उपयोग योग्य रूपांतरणों की एक pipeline संयोजित करना चाहते हैं।
- एक मान महँगा है और केवल कुछ कोड पथों पर ज़रूरी है, जैसे एक विस्तृत diff जो केवल तब शामिल होता है जब एक log स्तर सक्षम हो।
- आप Haskell लिख रहे हैं, या दूसरी भाषाओं में आलसी संरचनाएँ (Scala का `LazyList`, Java streams, C# LINQ, Python generators) उपयोग कर रहे हैं, और उन्हें मुहावरेदार ढंग से उपयोग करना चाहते हैं।

## कब उपयोग न करें

- आपको वैसे भी हर तत्व चाहिए और collection आराम से memory में फ़िट होता है। उत्सुक arrays debug करने में सरल और अक्सर तेज़ हैं।
- मूल्यांकन के ऐसे दुष्प्रभाव हैं जिनका समय मायने रखता है (writes, शुल्क, सूचनाएँ)। उन्हें टालना प्रभावों के क्रम को इस पर निर्भर बनाता है कि कौन कब खींचता है।
- आलसी अनुक्रम एक से अधिक बार उपभोग किया जाएगा। generators एकल-उपयोग हैं; एक दूसरा pass चुपचाप कुछ नहीं देखता, और स्रोत को फिर से बनाना काम दोहराता है।
- त्रुटियों को एक ज्ञात बिंदु पर सामने आना होगा। आलस्य के साथ, पृष्ठ 37 में एक विफलता वहाँ दिखती है जहाँ भी उपभोक्ता उतनी दूर खींचते समय संयोग से हो।
- लंबे समय तक चलने वाली आलसी संरचनाएँ अमूल्यांकित thunks की बड़ी श्रृंखलाएँ या बड़े इनपुट के संदर्भ रखेंगी (एक [space leak](https://en.wikipedia.org/wiki/Space_leak))।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उत्पादक और उपभोक्ता अलग और पुनः उपयोग योग्य रहते हैं, फिर भी केवल ज़रूरी काम होता है। | यह अनुमान लगाना कठिन कि कोड कब (और क्या) चलता है। |
| असीमित और बहुत बड़े स्रोतों के साथ काम करता है। | संचित thunks या रखे गए संदर्भों से space leaks। |
| pipelines में मध्यवर्ती collections से बचता है। | debugging कठिन है: stack traces उपभोक्ता दिखाते हैं, उत्पादक का तर्क नहीं। |
| महँगे मान अप्रयुक्त होने पर कुछ नहीं लागत रखते। | एकल-उपयोग iterators दो बार पुनरावृत्ति करने वालों को चौंकाते हैं। |
| जल्दी समाप्ति `return()` के ज़रिए संसाधन बंद करती है। | generators का प्रति-तत्व ओवरहेड एक तंग उत्सुक लूप से अधिक हो सकता है। |

केंद्रीय तनाव एक ओर modularity और दक्षता, दूसरी ओर पूर्वानुमेयता है। ह्यूज़ ने तर्क दिया कि आलस्य “गोंद” के दो प्रकारों में से एक है (उच्च-क्रम फ़ंक्शनों के साथ) जो फ़ंक्शनल programs को modular बनाते हैं। क़ीमत यह है कि मूल्यांकन क्रम अब वह क्रम नहीं है जिसमें आप कोड पढ़ते हैं। एक शुद्ध भाषा में वह अधिकतर हानिरहित है; TypeScript में, दुष्प्रभावों को आलसी pipelines के किनारों पर रखें और उपभोक्ता को एकमात्र जगह बनाएँ जो तय करती है कि कितना खींचना है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डिफ़ॉल्ट रूप से सख़्त, उद्देश्य से आलसी।** TypeScript में, आलस्य चुनने पर है। अनुक्रमों के लिए generators और अकेले मानों के लिए एक `Lazy` thunk उपयोग करें। इसे ऐसे getters से नक़ली न बनाएँ जो हर बार फिर से गणना करते हैं; वह call-by-name है, call-by-need नहीं।
- **`finally` में सफ़ाई करें।** जब एक उपभोक्ता `for...of` या `for await...of` से बाहर निकलता है, तो runtime iterator पर `return()` कॉल करता है, जो उत्पादक का `finally` block चलाता है। वहाँ cursors, connections, और file handles बंद करें।
- **backpressure न भूलें।** एक pull-आधारित async generator में स्वाभाविक backpressure है: यह केवल माँगे जाने पर लाता है। उसे एक event emitter में बदलना या पहले से लाना वह खो देता है जब तक आप एक सीमित buffer न जोड़ें।
- **memoize करें, लेकिन जान-बूझकर।** thunks अपना मान हमेशा याद रखते हैं। प्रति request cache करें (जैसा `chaseList` अपने `standing` map के साथ करता है), वैश्विक रूप से नहीं, जब तक डेटा वास्तव में कभी न बदले।
- **Iterator सहायक।** हाल के JavaScript runtimes synchronous iterators के लिए `Iterator.prototype.map`, `filter`, `take`, और `drop` भेजते हैं, जो कई मामलों में हाथ से लिखे चरणों को अनावश्यक बनाते हैं। उन पर निर्भर होने से पहले अपना लक्ष्य runtime जाँचें।
- **Testing।** एक नक़ली उत्पादक उपयोग करें जो गिनता है कि कितने items या पृष्ठ खींचे गए, और assert करें कि उपभोक्ता जल्दी रुका।

## ज्ञात उपयोग

- हैस्केल डिफ़ॉल्ट रूप से आलसी मूल्यांकन करता है, और उसके मानक सूची फ़ंक्शन उसके चारों ओर डिज़ाइन किए गए हैं।
- पाइथन generators और `itertools`, `IEnumerable` के साथ C# LINQ, Java streams, Scala का `LazyList`, और Kotlin sequences सभी आलसी, pull-आधारित pipelines देते हैं।
- जावास्क्रिप्ट generators और async generators भाषा में आलसी अनुक्रम लागू करते हैं, और Node.js readable streams को `for await...of` के साथ आलसी रूप से उपभोग किया जा सकता है।
- डेटाबेस cursors और ORM query builders परिणामों पर पुनरावृत्ति होने तक निष्पादन टालते हैं।
- निक्स expression भाषा आलसी है, इसलिए एक बड़े package समूह से एक package का मूल्यांकन केवल उन परिभाषाओं का मूल्यांकन करता है जिन पर वह package निर्भर करता है।

## संबंधित पैटर्न

- [मेमोइज़ेशन](../मेमोइज़ेशन/): call-by-need एक टाले गए मान को memoize करता है; memoization एक फ़ंक्शन को कई इनपुट पर cache करता है।
- [इटरेटर](../इटरेटर/): वह object-oriented protocol जिस पर आलसी अनुक्रम बने हैं।
- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): एक object बनाना पहले उपयोग तक टालता है; यह एक field या singleton पर लागू आलसी मूल्यांकन है।
- [लेज़ी लोड](../लेज़ी-लोड/): एक डेटाबेस से संबंधित डेटा load करना पहुँच तक टालता है, उसी विचार का एक enterprise-application रूप।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): architectural चचेरा भाई; आलसी चरण pull-आधारित प्रवाह वाले in-process filters हैं।
- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): वह refactoring जो एक हाथ से मिलाए लूप को संयोजन योग्य चरणों में बदलती है, जिसे आलस्य कुशल रखता है।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): आलसी pipelines अनुक्रम transformers के संयोजन हैं।
- [वर्चुअलाइज़्ड लिस्ट](../वर्चुअलाइज़्ड-लिस्ट/): एक लंबी सूची की केवल दृश्यमान पंक्तियाँ render करता है, UI पर लागू आलस्य।

## संदर्भ और आगे पढ़ने के लिए

- John Hughes, “Why Functional Programming Matters”, *The Computer Journal* 32(2), 1989। <https://www.cse.chalmers.se/~rjmh/Papers/whyfp.html>
- Peter Henderson और James H. Morris Jr., “A Lazy Evaluator”, *Proceedings of the 3rd ACM Symposium on Principles of Programming Languages* (POPL), 1976।
- Daniel P. Friedman और David S. Wise, “CONS Should Not Evaluate Its Arguments”, *Automata, Languages and Programming* (ICALP), Edinburgh University Press, 1976 में।
- Harold Abelson और Gerald Jay Sussman, Julie Sussman के साथ, *Structure and Interpretation of Computer Programs*, दूसरा संस्करण, MIT Press, 1996। खंड 3.5, “Streams”।
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998। amortized दक्षता के लिए एक उपकरण के रूप में आलसी मूल्यांकन।
- John Launchbury, “A Natural Semantics for Lazy Evaluation”, *Proceedings of the 20th ACM Symposium on Principles of Programming Languages* (POPL), 1993।
- MDN Web Docs, “function*”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*>
- Wikipedia, “Lazy evaluation”। <https://en.wikipedia.org/wiki/Lazy_evaluation>
