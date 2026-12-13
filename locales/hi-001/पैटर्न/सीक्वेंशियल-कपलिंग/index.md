---
title: सीक्वेंशियल कपलिंग
slug: सीक्वेंशियल-कपलिंग
category: anti-patterns
kind: anti-pattern
summary: एक class केवल तभी काम करती है जब callers इसके methods को एक विशेष क्रम में call करें, और इसके interface में कुछ भी उन्हें नहीं बताता कि वह क्रम क्या है।
aliases:
  - अनुक्रमिक युग्मन
  - क्रमिक कपलिंग
  - कालिक युग्मन
  - Sequential Coupling
  - Temporal Coupling
tags:
  - api-design
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - टाइपस्टेट
  - बिल्डर
  - टेम्पलेट-मेथड
  - रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन
  - फ़ाइनाइट-स्टेट-मशीन
  - अस्थायी-फ़ील्ड
  - डिज़ाइन-बाय-कॉन्ट्रैक्ट
  - फ़्लुएंट-इंटरफ़ेस
---
# सीक्वेंशियल कपलिंग

## सारांश

sequential coupling एक object है जिसके methods को एक निश्चित क्रम में call करना होता है (`load()` से पहले `init()`, `write()` से पहले `open()`, `submit()` से पहले `close()`) जबकि इसका interface आपको उनमें से किसी को भी किसी भी समय call करने देता है। क्रम दस्तावेज़ीकरण में, मूल लेखकों के दिमाग़ में, या run time पर fire होने वाले एक exception में रहता है। हर caller को protocol फिर से खोजना होता है, और compiler मदद नहीं कर सकता, क्योंकि जहाँ तक type सिस्टम का संबंध है हर क्रम वैध है।

## अन्य नाम

कालिक युग्मन (Temporal Coupling), Andrew Hunt और David Thomas द्वारा *The Pragmatic Programmer* में और Mark Seemann द्वारा उपयोग किया नाम, जो इसे API (application programming interface) डिज़ाइन में एक डिज़ाइन smell कहते हैं। सावधान रहें: distributed systems में, “temporal coupling” अधिक बार यह मतलब रखता है कि एक अनुरोध सफल होने के लिए दो सर्विसें एक ही क्षण में उपलब्ध होनी चाहिए। वह अलग इलाजों (asynchronous [मैसेजिंग](../मैसेजिंग/), queues) के साथ एक अलग समस्या है। यह page एक object या module के अंदर call क्रम के बारे में है।

## लक्षण

- **`init`, `setup`, `begin`, `start`, `open`, `prepare`, या `configure` नामक methods।** Wikipedia परिभाषा इन prefixes को क्लासिक संकेत के रूप में इंगित करती है। एक public `initialize()` method लगभग हमेशा मतलब रखता है कि constructor ने काम पूरा नहीं किया।
- **स्थिति के बारे में रनटाइम त्रुटियाँ।** जैसे “Connection not open”, “Not initialized”, “Call prepare() first”, या “Builder already consumed” वाले त्रुटि संदेश। ऑब्जेक्ट क्रम जानता है; यह बस इसे टाइपों में व्यक्त नहीं कर सकता, इसलिए ग़लती केवल चलते समय पकड़ी जाती है।
- **एक method द्वारा set और दूसरे द्वारा पढ़े nullable fields।** एक field जो `connect()` चलने तक `undefined` है, `if (!this.socket) throw` द्वारा संरक्षित, [अस्थायी फ़ील्ड](../अस्थायी-फ़ील्ड/) smell और sequential coupling का तंत्र है।
- **त्रुटियों के बजाय मौन दुर्व्यवहार।** बदतर प्रकार throw नहीं करता: `open()` से पहले `flush()` call करना कुछ नहीं करता, और data खो जाता है। Wikipedia की उपमा एक कार है जो engine शुरू किए बिना gas दबाने पर crash नहीं होती; यह बस नहीं चलती।
- **copy-paste किए call क्रम।** हर caller के पास एक ही क्रम में एक ही पाँच पंक्तियाँ हैं, क्योंकि यह एकमात्र क्रम है जो काम करता है। वे पंक्तियाँ protocol हैं, प्रति caller एक बार लिखी।
- **परीक्षण जो objects को चरण दर चरण set up करते हैं** और तब टूटते हैं जब कोई setup का क्रम बदलता है।

## कारण

- **दो-चरण निर्माण।** frameworks और पुराने patterns जिन्हें setters या एक `init` method के बाद एक no-argument constructor चाहिए वास्तविक निर्माण काम को एक अलग call में धकेलते हैं।
- **asynchronous setup।** TypeScript में constructors `async` नहीं हो सकते, इसलिए एक class जिसे एक network connection चाहिए एक `await client.connect()` उगाती है जिसे callers को याद रखना होता है।
- **एक stateful protocol को सीधे लपेटना।** file handles, database transactions, payment terminals, और printer queues के वास्तविक जीवनचक्र हैं। हर protocol चरण को एक public method के रूप में उजागर करना एक API डिज़ाइन करने के बजाय wire protocol को प्रतिबिंबित करता है।
- **क्रमिक वृद्धि।** एक class एक method के साथ शुरू होती है। एक दूसरे method को कुछ तैयारी चाहिए, इसलिए एक `prepare()` “अभी के लिए” जोड़ा जाता है। फिर साफ़ करने के लिए एक `finish()`।
- **लचीलेपन के लिए अनुकूलन।** लेखक हर चरण उजागर करते हैं ताकि उन्नत callers उन्हें interleave कर सकें, और हर सामान्य caller इसके लिए भुगतान करता है।

## परिणाम

- **bugs compile time से run time पर जाते हैं।** क्रम एक पूर्व-शर्त है ([डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/) शब्दों में) जिसे कोई type जाँचता नहीं। दुरुपयोग production में सामने आता है, कभी-कभी एक exception के बजाय data हानि के रूप में।
- **callers object की आंतरिक state machine से coupled हैं।** protocol बदलना (उदाहरण के लिए, एक आवश्यक `authenticate()` चरण जोड़ना) चुपचाप हर उस caller को तोड़ता है जो इसके बारे में नहीं जानता।
- **संसाधन रिसाव।** अगर `close()` को `open()` के बाद आना चाहिए, तो बीच में throw करने वाला कोई भी caller एक connection, एक file handle, या एक lock लीक करता है, जब तक हर caller वही `try`/`finally` न लिखे।
- **खोज योग्यता प्रभावित होती है।** autocomplete हर समय सभी methods प्रदान करता है, इसलिए एक नए developer के पास कोड से ही क्रम सीखने का कोई तरीका नहीं।
- **concurrency ख़तरे।** एक object साझा करने वाले दो callers चरणों को interleave कर सकते हैं, इसलिए एक caller का `begin()` दूसरे के `commit()` से मिलता है।

## उदाहरण

एक warehouse सर्विस एक carrier API के ज़रिए shipping labels उत्पन्न करती है। carrier को एक batch खोलना, shipments जोड़ना, batch बंद करना (जो pricing lock करता है), और फिर submit करना चाहिए। client class उन चरणों को प्रतिबिंबित करती है।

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

class में पाँच public methods हैं और उन्हें call करने का ठीक एक सही तरीका। `close()` से पहले `submit()` carrier से एक भ्रमित करने वाला HTTP 409 लौटाता है। `for` loop में एक exception carrier की तरफ़ एक खुला batch छोड़ता है, जो एक दैनिक सीमा के विरुद्ध गिना जाता है। एक दूसरा caller जो `submit()` के बाद उसी client का पुन: उपयोग करता है `add()` से “Batch already closed” पाता है। signatures में कुछ भी इसमें से किसी का संकेत नहीं देता।

## रीफ़ैक्टर किया गया समाधान

तीन पूरक इलाज हैं। सबसे हल्का चुनें जो callers से क्रम का बोझ हटाता है।

**1. आवश्यक setup निर्माण में करें।** आवश्यक मान constructor parameters में जाते हैं, और async setup एक static factory में जाता है, इसलिए एक object जो मौजूद है पहले से उपयोग योग्य है। यह protocol से `configure()` और `open()` हटाता है।

**2. शेष स्थितियों को types में encode करें।** हर चरण एक नया object लौटाता है जो केवल अगली स्थिति में मान्य operations उजागर करता है। यह [टाइपस्टेट](../टाइपस्टेट/) तकनीक है, एक staged [बिल्डर](../बिल्डर/) से संबंधित। एक खुले batch में `add()` और `close()` हैं; एक बंद batch में केवल `submit()` है। ग़लत क्रम अब compile नहीं होते।

**3. caller के लिए क्रम के स्वामी बनें।** जब अधिकांश callers एक ही पूरा क्रम चाहते हैं, तो एक function प्रदान करें जो इसे चलाता है, गारंटीकृत सफ़ाई के साथ। यह [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) और [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/) के पीछे का “execute around” विचार है: caller परिवर्तनशील भाग प्रदान करता है, और API क्रम प्रदान करता है।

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

state machine अभी भी मौजूद है, क्योंकि carrier के protocol में एक है, लेकिन यह अब types में दृश्य है: `OpenBatch` और `ClosedBatch` स्थितियाँ हैं, और methods संक्रमण हैं। कोई nullable fields नहीं और कोई “not open” जाँच नहीं, क्योंकि एक `OpenBatch` जो खुला नहीं है बनाया नहीं जा सकता। अधिकांश callers कभी स्थितियाँ नहीं देखते; वे `createLabels` call करते हैं।

TypeScript 5.2 या बाद में `esnext.disposable` library उपलब्ध होने पर, आप `OpenBatch` पर `Symbol.asyncDispose` भी लागू कर सकते हैं और callers को `await using batch = await OpenBatch.open(...)` लिखने दे सकते हैं, ताकि सफ़ाई scope निकास पर स्वचालित रूप से चले। वह RAII (resource acquisition is initialization) का भाषा-स्तरीय रूप है।

## कब उपयोग करें

कुछ क्रम आवश्यकताएँ स्वीकार्य और यहाँ तक कि अपेक्षित हैं:

- **प्रसिद्ध जीवनचक्र प्रोटोकॉल।** फ़ाइलों पर `open`/`read`/`close` और डेटाबेस ट्रांज़ैक्शन पर `begin`/`commit`/`rollback` इतने परिचित हैं कि उन्हें उजागर करने वाला एक पतला रैपर ठीक है, विशेष रूप से जब एक उच्च-स्तरीय सहायक भी मौजूद हो।
- **एक सुरक्षित फ़साड के पीछे निम्न-स्तरीय बिल्डिंग ब्लॉक।** एक ड्राइवर कच्चे चरण उजागर कर सकता है अगर लाइब्रेरी का सार्वजनिक प्रवेश बिंदु क्रम का स्वामी है।
- **फ़्रेमवर्क जीवनचक्र हुक।** `mount` और `unmount` कॉलबैक वाले यूआई (उपयोगकर्ता इंटरफ़ेस) घटक अनुक्रमिक रूप से युग्मित हैं, लेकिन फ़्रेमवर्क, एप्लिकेशन नहीं, उन्हें क्रम में कॉल करता है। [हॉलीवुड सिद्धांत](../हॉलीवुड-सिद्धांत/) इसे सुरक्षित बनाता है।
- **प्रदर्शन-महत्वपूर्ण कोड** जहाँ प्रति स्थिति संक्रमण एक नया ऑब्जेक्ट आवंटित करना मापने योग्य रूप से बहुत महँगा है, और एपीआई कम कॉलरों के साथ आंतरिक है।

## कब उपयोग न करें

- **जब object एक सार्वजनिक या व्यापक रूप से उपयोग किया API है।** हर caller protocol के लिए भुगतान करता है, और हर protocol बदलाव उनमें से कुछ को तोड़ता है।
- **जब एक लापता चरण चुपचाप विफल होता है।** data हानि या no-ops exceptions से बदतर हैं; फिर से डिज़ाइन करें ताकि ग़लत क्रम न हो सके।
- **जब चरण संसाधन रखते हैं।** connections, locks, और file handles को गारंटीकृत सफ़ाई चाहिए, जिसका मतलब एक API है जो क्रम का स्वामी है।
- **जब क्रम केवल इसलिए मौजूद है क्योंकि निर्माण विभाजित था।** अगर `init()` बस वह पूरा करता है जो constructor ने शुरू किया, तो उन्हें merge करें।
- **जब सभी callers एक ही क्रम दोहराते हैं।** इसे एक बार एक function के रूप में लिखें और callers को उसका उपयोग करने दें।

## संबंधित पैटर्न

- [टाइपस्टेट](../टाइपस्टेट/): type-स्तरीय इलाज; हर स्थिति केवल अपने मान्य operations के साथ एक अलग type है।
- [बिल्डर](../बिल्डर/): एक staged या step builder एक आवश्यक निर्माण क्रम को types में बदलता है, और एक अकेला `build()` बिखरे setters को बदलता है।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): sequential coupling के लिए क्लासिक refactoring; आधार algorithm क्रम का स्वामी है और subclasses चरण भरते हैं।
- [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/): setup और सफ़ाई को object जीवनकाल से बाँधता है ताकि callers किसी को भी भूल न सकें।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/): छिपे protocol को स्पष्ट बनाता है जब स्थितियाँ कई हों या संक्रमण data-संचालित हों।
- [अस्थायी फ़ील्ड](../अस्थायी-फ़ील्ड/): केवल कुछ calls के बीच मान्य fields का code smell, sequential coupling के पीछे सामान्य तंत्र।
- [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/): क्रम को एक पूर्व-शर्त के रूप में नाम देता है; इसे प्रलेखित करने के लिए उपयोगी, हालाँकि केवल types इसे run time से पहले लागू कर सकते हैं।
- [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/): chained calls या तो क्रम छिपा सकते हैं (अच्छा) या लंबी आवश्यक chains बना सकते हैं (बुरा); अच्छा प्रकार पाने के लिए typestate के साथ मिलाएँ।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Sequential coupling”। <https://en.wikipedia.org/wiki/Sequential_coupling>
- Andrew Hunt और David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999। temporal coupling और concurrency के लिए डिज़ाइन पर खंड।
- Mark Seemann, “Design Smell: Temporal Coupling”, ploeh blog, 24 मई 2011। poka-yoke (ग़लती-रोधी) API डिज़ाइन पर उनकी श्रृंखला का हिस्सा। <https://blog.ploeh.dk/2011/05/24/DesignSmellTemporalCoupling/>
- Robert E. Strom और Shaula Yemini, “Typestate: A Programming Language Concept for Enhancing Software Reliability”, *IEEE Transactions on Software Engineering*, 1986। typestate का मूल।
- Wikipedia, “Typestate analysis”। <https://en.wikipedia.org/wiki/Typestate_analysis>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Template Method और Builder।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। कई parameters वाले objects के लिए builders, और दो-चरण निर्माण की समस्याएँ।
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। पूर्व-शर्तें और class invariants उस अनुबंध के रूप में जिसका एक caller को सम्मान करना है।
- TypeScript दस्तावेज़ीकरण, “TypeScript 5.2 release notes”, `using` declarations और स्पष्ट संसाधन प्रबंधन के लिए। <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
