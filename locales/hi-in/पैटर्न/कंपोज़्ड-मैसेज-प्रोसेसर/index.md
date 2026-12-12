---
title: कंपोज़्ड मैसेज प्रोसेसर
slug: कंपोज़्ड-मैसेज-प्रोसेसर
category: enterprise-integration
kind: pattern
summary: एक संयुक्त संदेश को भागों में विभाजित करके, हर भाग को उसे संभालने वाले processor पर route करके, और परिणामों को एक उत्तर में एकत्र करके संसाधित करें।
aliases:
  - कंपोज़्ड मैसेज प्रोसेसर
  - संयोजित संदेश processor
  - Composed Message Processor
  - Split-Route-Aggregate
tags:
  - messaging
  - routing
  - integration
  - composite
related:
  - स्प्लिटर
  - एग्रीगेटर
  - कंटेंट-आधारित-राउटर
  - स्कैटर-गैदर
  - रूटिंग-स्लिप
  - प्रोसेस-मैनेजर
  - api-कंपोज़िशन
  - कोरिलेशन-आइडेंटिफ़ायर
---
# कंपोज़्ड मैसेज प्रोसेसर

## सारांश

एक Composed Message Processor कई तत्वों से बना एक संदेश संभालता है, जिनमें से हर एक को अलग प्रकार का प्रसंस्करण चाहिए। यह संदेश को भागों में [विभाजित](../स्प्लिटर/) करता है, हर भाग को एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) के ज़रिए उपयुक्त processor पर भेजता है, और अलग परिणामों को वापस एक अकेले संदेश में [एकत्र](../एग्रीगेटर/) करता है। बाहर से यह एक फ़िल्टर जैसा व्यवहार करता है: एक संदेश अंदर, एक संदेश बाहर।

## अन्य नाम

विभाजित-route-एकत्र (Split-Route-Aggregate), या split-process-join। Hohpe और Woolf इसे तीन सरल पैटर्न से बने एक संयुक्त पैटर्न के रूप में प्रस्तुत करते हैं, और कई एकीकरण फ़्रेमवर्क इसे एक अकेले घटक के बजाय एक नुस्ख़े के रूप में दस्तावेज़ित करते हैं।

## उद्देश्य

एक संयुक्त संदेश के हर तत्व को उस सिस्टम से संसाधित करें जो उसमें विशेषज्ञ है, जबकि पूरे ऑपरेशन को बाकी एकीकरण के सामने एक अकेले संयुक्त परिणाम वाले एक अकेले क़दम के रूप में प्रस्तुत करें।

## समस्या

एक खुदरा विक्रेता एक ही checkout में तीन प्रकार का सामान बेचता है: गोदामों में रखे भौतिक प्रोडक्ट, सॉफ़्टवेयर लाइसेंस और ई-बुक जैसे डिजिटल प्रोडक्ट, और गिफ़्ट कार्ड। एक ऑर्डर स्वीकार करने से पहले, उसे पुष्टि करनी होगी कि हर पंक्ति पूरी की जा सकती है। हर प्रकार की पंक्ति एक अलग सिस्टम द्वारा जाँची जाती है: गोदाम inventory सर्विस, लाइसेंस सर्वर, और गिफ़्ट कार्ड जारीकर्ता। हर एक की अपनी API, latency, और विफलता के तरीक़े हैं।

ऑर्डर सर्विस एक उत्तर चाहती है: “यह ऑर्डर पूरा किया जा सकता है” या “ये पंक्तियाँ नहीं”। उसे यह नहीं जानना चाहिए कि तीन सिस्टम मौजूद हैं, उन्हें सही तरीक़े से कॉल करना तो दूर। बदले में, अलग सिस्टम को उन पंक्तियों से भरे पूरे ऑर्डर प्राप्त नहीं होने चाहिए जिन्हें वे नहीं समझते।

आप ऑर्डर सर्विस से पंक्तियों पर loop करवा सकते हैं और हर सिस्टम को कॉल करवा सकते हैं। यह तब तक काम करता है जब तक एक चौथा प्रोडक्ट टाइप नहीं आता (सदस्यताएँ), जब तक लाइसेंस सर्वर धीमा नहीं होता और checkout time out नहीं होता, या जब तक दूसरी टीम एक अलग प्रवाह में वही सत्यापन नहीं चाहती और loop कॉपी नहीं करती। आप जो चाहते हैं वह है “हर पंक्ति को उसके मालिक से जाँचो, फिर सारांश दो” को एक पुन: प्रयोज्य क़दम के रूप में पैकेज करना।

## संदर्भ और प्रभावी कारक

- **एक संदेश, कई विशेषज्ञ।** संदेश का हर तत्व एक अलग प्रसंस्करण सिस्टम का है।
- **कॉलर एक परिणाम चाहता है।** downstream लॉजिक को “सत्यापित ऑर्डर” संभालना चाहिए, पंक्ति-स्तर के उत्तरों का बिखराव नहीं।
- **processors को अप्रासंगिक डेटा नहीं देखना चाहिए।** हर सिस्टम को पूरे ऑर्डर भेजना उन्हें ऑर्डर फ़ॉर्मेट से जोड़ता है और डेटा लीक करता है।
- **भाग समानांतर में संसाधित किए जा सकते हैं।** पंक्तियाँ स्वतंत्र हैं, इसलिए कुल latency सबसे धीमी जाँच के क़रीब होनी चाहिए, योग के नहीं।
- **कुछ भाग विफल होंगे या कभी उत्तर नहीं देंगे।** संयुक्त परिणाम को बताना होगा कि कौन सी पंक्तियाँ अज्ञात हैं, और क़दम को एक समय-सीमा के भीतर ख़त्म होना होगा।
- **नए तत्व टाइप आएँगे।** एक जोड़ने का मतलब एक route और एक processor जोड़ना होना चाहिए, प्रवाह फिर से लिखना नहीं।

## समाधान

तीन पैटर्न को एक अकेली इकाई में जोड़ें:

1. **Splitter**: आने वाले संदेश को भागों में तोड़ें, प्रति तत्व एक, हर एक मूल संदेश के [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/), अपनी स्थिति, और कुल गिनती से चिह्नित।
2. **Router**: हर भाग को उसके टाइप को संभालने वाले processor पर भेजें। आमतौर पर यह प्रोडक्ट प्रकार जैसे किसी फ़ील्ड पर keyed एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) है।
3. **Processors**: हर एक अपने भाग संभालता है और correlation metadata रखते हुए एक साझा परिणाम चैनल पर उत्तर देता है।
4. **Aggregator**: correlation identifier से परिणाम इकट्ठा करें, तय करें कि समूह कब पूरा है (सभी भागों ने उत्तर दिया, या समय-सीमा बीत गई), और उन्हें एक जाने वाले संदेश में जोड़ें।

प्रतिभागी हैं संयुक्त इनपुट संदेश, splitter, router, विशेष processors, परिणाम चैनल, aggregator, और संयोजित आउटपुट संदेश।

परिभाषित विशेषता, और [स्कैटर-गैदर](../स्कैटर-गैदर/) से अंतर, यह है कि हर processor क्या प्राप्त करता है। एक composed message processor में, हर processor संदेश का एक अलग भाग प्राप्त करता है, सामग्री से चुना। scatter-gather में, कई processors एक ही अनुरोध प्राप्त करते हैं और उत्तरों में प्रतिस्पर्धा या योगदान करते हैं। इसकी तुलना एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) से भी करें, जहाँ एक संदेश क्रम में कई processors पर जाता है, और एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) से, जो मध्यवर्ती परिणामों के आधार पर अगला क़दम गतिशील रूप से तय करता है।

## संरचना

```mermaid
flowchart LR
    IN[(orders-to-validate)] --> S[[Splitter]]
    S --> R{Content-Based Router}
    R -->|physical| INV[Inventory service]
    R -->|digital| LIC[License server]
    R -->|gift card| GC[Gift card issuer]
    INV --> RES[(line-results)]
    LIC --> RES
    GC --> RES
    RES --> A[[Aggregator]]
    A --> OUT[(validated-orders)]
```

एक ऑर्डर आता है और पंक्तियों में विभाजित होता है। router भौतिक पंक्तियों को inventory, डिजिटल पंक्तियों को लाइसेंस सर्वर, और गिफ़्ट कार्ड पंक्तियों को जारीकर्ता को भेजता है। हर processor ऑर्डर ID और पंक्ति स्थिति के साथ एक साझा परिणाम चैनल पर उत्तर देता है। aggregator तब तक प्रतीक्षा करता है जब तक ऑर्डर की हर पंक्ति का एक परिणाम न हो, या समय-सीमा न बीत जाए, और एक सत्यापित ऑर्डर प्रकाशित करता है। `orders-to-validate` और `validated-orders` के बीच सब कुछ ऑर्डर सर्विस के लिए अदृश्य है।

## उदाहरण

एक broker-आधारित सिस्टम में, आरेख का हर बॉक्स एक अलग घटक है, और आप इसे उनके अपने पृष्ठों पर [स्प्लिटर](../स्प्लिटर/) और [एग्रीगेटर](../एग्रीगेटर/) उदाहरणों से बनाएँगे। कई टीमें इसके बजाय एक in-process वर्ज़न से शुरू करती हैं, जहाँ भाग promises के साथ समवर्ती रूप से संभाले जाते हैं और “चैनल” फ़ंक्शन कॉल हैं। संरचना वही है, और बाद में queues पर जाना अधिकतर जोड़ने का काम है। यहाँ वह वर्ज़न एक पुन: प्रयोज्य class के रूप में है।

```typescript
export type PartProcessor<P, R> = (part: P, signal: AbortSignal) => Promise<R>;

export interface ComposedOptions<M, P, R, O> {
  split: (message: M) => P[];
  route: (part: P) => string;
  processors: Readonly<Record<string, PartProcessor<P, R>>>;
  onPartFailure: (part: P, error: unknown) => R; // turn a failure into a result, so one bad part cannot sink the rest
  aggregate: (message: M, results: R[]) => O;
  partTimeoutMs: number;
  maxConcurrency: number;
}

export class ComposedMessageProcessor<M, P, R, O> {
  constructor(private readonly options: ComposedOptions<M, P, R, O>) {}

  async process(message: M): Promise<O> {
    const parts = this.options.split(message);
    const results = new Array<R>(parts.length);
    let nextIndex = 0;

    const worker = async (): Promise<void> => {
      while (nextIndex < parts.length) {
        const index = nextIndex++;
        const part = parts[index];
        results[index] = await this.processPart(part);
      }
    };

    const workers = Array.from({ length: Math.min(this.options.maxConcurrency, parts.length) }, worker);
    await Promise.all(workers);
    return this.options.aggregate(message, results); // results keep the original part order
  }

  private async processPart(part: P): Promise<R> {
    const destination = this.options.route(part);
    const processor = this.options.processors[destination];
    if (!processor) return this.options.onPartFailure(part, new Error(`no processor for route "${destination}"`));
    try {
      return await processor(part, AbortSignal.timeout(this.options.partTimeoutMs));
    } catch (error) {
      return this.options.onPartFailure(part, error);
    }
  }
}
```

अब उस पर बना ऑर्डर सत्यापन। router प्रोडक्ट प्रकार पर key करता है, हर processor एक बाहरी सिस्टम को अनुकूलित करता है, और aggregator तय करता है कि पूरा ऑर्डर स्वीकार्य है या नहीं।

```typescript
type ProductKind = "physical" | "digital" | "gift-card";

interface OrderLine { lineId: string; sku: string; kind: ProductKind; quantity: number; amountCents?: number }
interface Order { orderId: string; customerId: string; country: string; lines: OrderLine[] }

interface LineCheck {
  lineId: string;
  status: "available" | "unavailable" | "unknown";
  detail?: string;
  etaDays?: number;
}

interface OrderValidation {
  orderId: string;
  decision: "accept" | "reject" | "review";
  lines: LineCheck[];
}

declare const inventory: { reserveCheck(sku: string, qty: number, country: string, signal: AbortSignal): Promise<{ inStock: boolean; etaDays: number }> };
declare const licenses: { canIssue(sku: string, qty: number, country: string, signal: AbortSignal): Promise<boolean> };
declare const giftCards: { validateDenomination(sku: string, amountCents: number, signal: AbortSignal): Promise<boolean> };

type LinePart = { order: Pick<Order, "orderId" | "country">; line: OrderLine };

const validateOrder = new ComposedMessageProcessor<Order, LinePart, LineCheck, OrderValidation>({
  split: (order) => order.lines.map((line) => ({ order: { orderId: order.orderId, country: order.country }, line })),
  route: ({ line }) => line.kind,
  processors: {
    physical: async ({ order, line }, signal) => {
      const result = await inventory.reserveCheck(line.sku, line.quantity, order.country, signal);
      return { lineId: line.lineId, status: result.inStock ? "available" : "unavailable", etaDays: result.etaDays };
    },
    digital: async ({ order, line }, signal) => ({
      lineId: line.lineId,
      status: (await licenses.canIssue(line.sku, line.quantity, order.country, signal)) ? "available" : "unavailable",
      detail: "license availability depends on country",
    }),
    "gift-card": async ({ line }, signal) => ({
      lineId: line.lineId,
      status: (await giftCards.validateDenomination(line.sku, line.amountCents ?? 0, signal)) ? "available" : "unavailable",
    }),
  },
  onPartFailure: ({ line }, error) => ({ lineId: line.lineId, status: "unknown", detail: String(error) }),
  aggregate: (order, lines) => ({
    orderId: order.orderId,
    lines,
    decision: lines.some((l) => l.status === "unavailable")
      ? "reject"
      : lines.some((l) => l.status === "unknown")
        ? "review"
        : "accept",
  }),
  partTimeoutMs: 1_500,
  maxConcurrency: 8,
});

export async function onOrderSubmitted(order: Order): Promise<OrderValidation> {
  const validation = await validateOrder.process(order);
  if (validation.decision === "review") console.warn("order needs manual review", validation);
  return validation;
}
```

ध्यान दें कि processors कभी पूरा ऑर्डर नहीं देखते, केवल पंक्ति और उन्हें चाहिए दो फ़ील्ड। timeouts या एक अमैप प्रोडक्ट प्रकार से अज्ञात परिणाम, एक crash या एक मूक स्वीकृति के बजाय एक स्पष्ट “समीक्षा” निर्णय बन जाते हैं।

## कब उपयोग करें

- एक संदेश में कई तत्व हैं, और अलग तत्वों को अलग सिस्टम या सर्विस द्वारा संभाला जाना चाहिए।
- बाकी प्रवाह को एक संयुक्त परिणाम देखना चाहिए, जैसे एक अकेले क़दम ने संदेश संसाधित किया हो।
- तत्व स्वतंत्र रूप से और, आदर्श रूप से, समानांतर में संसाधित किए जा सकते हैं।
- आप नए तत्व टाइप आने की अपेक्षा करते हैं और उन्हें एक route और एक processor पंजीकृत करके जोड़ना चाहते हैं।
- आप वही “हर पंक्ति को उसके मालिक से जाँचो” लॉजिक कई प्रवाहों में पुन: उपयोग करना चाहते हैं।

## कब उपयोग न करें

- सभी तत्व एक ही processor को जाते हैं। [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) और एक aggregator के साथ एक [स्प्लिटर](../स्प्लिटर/) पर्याप्त है; route करने को कुछ नहीं।
- एक ही अनुरोध को कई processors को जाना होगा जो हर एक उसका उत्तर दें, उदाहरण के लिए प्रतिस्पर्धी मूल्य quotes पाने के लिए। वह [स्कैटर-गैदर](../स्कैटर-गैदर/) है।
- प्रसंस्करण क़दम एक-दूसरे पर निर्भर हैं या एक क्रम में चलने होंगे। एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) या एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) उपयोग करें।
- विभाजित भागों को कभी फिर से जोड़ने की ज़रूरत नहीं। aggregator हटाएँ और बस विभाजित और route करें।
- आप कई सर्विस से एक अकेले synchronous API उत्तर के लिए एक read model जोड़ रहे हैं। [API कंपोज़िशन](../api-कंपोज़िशन/) टिकाऊ एकत्रीकरण स्टेट के बिना बेहतर नाम और फ़िट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कॉलर एक परिणाम वाला एक अकेला क़दम देखते हैं | बनाने, deploy करने, और निगरानी करने को तीन चलते हिस्से (split, route, aggregate) |
| हर processor केवल वे भाग प्राप्त करता है जिन्हें वह समझता है | कुल latency सबसे धीमे भाग से सीमित है, साथ में एकत्रीकरण ओवरहेड |
| भाग समानांतर में चलते हैं, एक-दूसरे की विफलताओं से अलग | आंशिक परिणामों को स्पष्ट रूप से व्यक्त और संभाला जाना चाहिए |
| नए तत्व टाइप का मतलब एक नया route और processor है, बस | correlation, timeouts, और aggregator स्टेट परिचालन जटिलता जोड़ते हैं |
| एक ही संयुक्त प्रसंस्करण चाहने वाले प्रवाहों में पुन: प्रयोज्य | debugging कई घटकों में फैलती है जब तक tracing correlation ID का पालन न करे |

केंद्रीय तनाव encapsulation और दृश्यता के बीच है। पैटर्न का मूल्य यह है कि यह एक fan-out और fan-in को एक interface के पीछे छिपाता है, इसलिए कॉलर एक संदेश अंदर और एक संदेश बाहर देखता है। वही छिपाना यह भूलना आसान बनाता है कि एक अकेला “ऑर्डर सत्यापित करें” कॉल तीन सिस्टम पर निर्भर है, जिनमें से हर एक धीमा या बंद हो सकता है। भागों को अपनी observability में उजागर करें भले ही आप उन्हें अपने interfaces में छिपाएँ: हर भाग को parent correlation ID से चिह्नित करें, विभाजन के पार trace करें, और “आंशिक” को एक स्पष्ट परिणाम बनाएँ जिसे कॉलर को संभालना होगा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **in-process या वितरित तय करें।** ऊपर का in-process वर्ज़न सरल और तेज़ है, लेकिन इसकी स्टेट कॉल की अवधि के लिए memory में रहती है। broker-आधारित वर्ज़न restarts से बचता है और processors को स्वतंत्र रूप से scale करता है, टिकाऊ aggregator स्टेट और correlation plumbing की क़ीमत पर।
- **परिणाम क्रम निर्धारक रखें।** हर परिणाम को उसके भाग के index पर संग्रहीत करें, या aggregator में sequence number से sort करें, ताकि आउटपुट इस पर निर्भर न हो कि कौन सा processor पहले ख़त्म हुआ।
- **विफलताओं को परिणामों में बदलें।** विफल या time out होने वाले भाग को एक typed “अज्ञात” परिणाम देना चाहिए, ताकि aggregator फिर भी पूरा हो सके और कॉलर तय कर सके। एक भाग से throw करने को दूसरों को नहीं फेंकना चाहिए।
- **समवर्तिता सीमित करें।** 400 पंक्तियों वाले ऑर्डर को inventory सर्विस के लिए 400 एक साथ कनेक्शन नहीं खोलने चाहिए। उदाहरण इसी कारण एक छोटा worker pool उपयोग करता है।
- **अज्ञात टाइप को कहीं दृश्यमान route करें।** बिना मेल खाते processor वाले तत्व को एक स्पष्ट विफलता परिणाम देना चाहिए या एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर जाना चाहिए, कभी ग़ायब नहीं होना चाहिए।
- **तीनों भाग अलग से टेस्ट करें।** split, route, और aggregate हर एक सादे डेटा पर शुद्ध फ़ंक्शन हैं। उन्हें सीधे टेस्ट करें, फिर विफल, अटकने वाले, और सफल नक़ली processors के साथ संयोजन टेस्ट करें।

## ज्ञात उपयोग

- अपाचे कैमल Composed Message Processor को दस्तावेज़ित करता है और इसे अपने `split` processor और एक एकत्रीकरण रणनीति से लागू करता है जो संभाले गए भागों से संयुक्त उत्तर बनाती है।
- स्प्रिंग इंटीग्रेशन प्रवाह आमतौर पर एक splitter, एक router, और एक aggregator जोड़ते हैं, correlation के लिए splitter द्वारा लगाए sequence headers पर भरोसा करते हुए।
- एडब्ल्यूएस Step Functions की Map स्टेट, iteration के अंदर एक Choice स्टेट के साथ, वही split-route-aggregate आकार एक workflow के रूप में लागू करती है, सभी iterations के परिणाम एक array में इकट्ठा करते हुए।
- होपे और वूल्फ़ इसे अपने ऑर्डर प्रसंस्करण उदाहरण में उपयोग करते हैं, जहाँ हर ऑर्डर आइटम उस आइटम टाइप के लिए ज़िम्मेदार inventory सिस्टम के विरुद्ध सत्यापित होता है।

## संबंधित पैटर्न

- [स्प्लिटर](../स्प्लिटर/): पहला चरण; संदेश को भागों में तोड़ता है।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): बीच का चरण; हर भाग को उसके processor पर भेजता है।
- [एग्रीगेटर](../एग्रीगेटर/): अंतिम चरण; परिणामों को एक संदेश में फिर से जोड़ता है।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): अलग भागों को अलग processors को भेजने के बजाय एक ही संदेश कई processors को भेजता है।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): एक संदेश को क्रम में कई क़दमों से संसाधित करता है।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): बहु-क़दम प्रवाहों का समन्वय करता है जिनका अगला क़दम पहले के परिणामों पर निर्भर है।
- [API कंपोज़िशन](../api-कंपोज़िशन/): कई सर्विस से एक API उत्तर बनाने के लिए उपयोग किया synchronous, query-पक्ष का चचेरा भाई।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): हर भाग और परिणाम को मूल संदेश से वापस बाँधता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। “Composed Message Processor” पैटर्न। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Composed Message Processor”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DistributionAggregate.html>
- Gregor Hohpe और Bobby Woolf, “Splitter”, Enterprise Integration Patterns वेबसाइट। वह ऑर्डर उदाहरण जिस पर यह पैटर्न बनता है। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- Apache Camel दस्तावेज़ीकरण, “Composed Message Processor”। <https://camel.apache.org/components/latest/eips/composed-message-processor.html>
- Spring Integration संदर्भ, “Splitter” और “Aggregator”। <https://docs.spring.io/spring-integration/reference/splitter.html>
- AWS दस्तावेज़ीकरण, “Map workflow state”, AWS Step Functions Developer Guide। <https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Chris Richardson, “Pattern: API Composition”, microservices.io। <https://microservices.io/patterns/data/api-composition.html>
- Claus Ibsen और Jonathan Anstey, *Camel in Action*, दूसरा संस्करण, Manning, 2018। <https://www.manning.com/books/camel-in-action-second-edition>
