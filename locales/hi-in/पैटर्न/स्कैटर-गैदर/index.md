---
title: स्कैटर-गैदर
slug: स्कैटर-गैदर
category: enterprise-integration
kind: pattern
summary: एक ही अनुरोध कई प्राप्तकर्ताओं को समानांतर में भेजें, फिर उनके उत्तर इकट्ठा करें और उन्हें एक अकेले उत्तर में जोड़ें।
aliases:
  - स्कैटर-गैदर
  - बिखेरो-बटोरो
  - Scatter-Gather
  - Fan-out/Fan-in
  - Broadcast-Aggregate
tags:
  - messaging
  - integration
  - parallelism
  - fan-out
related:
  - रेसिपिएंट-लिस्ट
  - एग्रीगेटर
  - पब्लिश-सब्सक्राइब-चैनल
  - कंपोज़्ड-मैसेज-प्रोसेसर
  - हेज्ड-रिक्वेस्ट
  - api-कंपोज़िशन
  - फ़ोर्क-जॉइन
  - कोरिलेशन-आइडेंटिफ़ायर
---
# स्कैटर-गैदर

## सारांश

Scatter-Gather एक अनुरोध एक साथ कई प्राप्तकर्ताओं को भेजता है, उनके उत्तरों की प्रतीक्षा करता है, और उन्हें एक उत्तर में जोड़ता है। “scatter” आधा एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) या एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) है; “gather” आधा एक [एग्रीगेटर](../एग्रीगेटर/) है। यह “हर carrier से quotes लो और सबसे सस्ता दिखाओ”, “हर shard से पूछो और परिणाम मिलाओ”, और “हर बैंक को कॉल करो और सबसे अच्छी दर चुनो” के पीछे का पैटर्न है।

## अन्य नाम

फैलाव/समेटन (fan-out/fan-in, Azure Durable Functions और कई workflow engines द्वारा उपयोग किया नाम), Broadcast-Aggregate। Hohpe और Woolf दो रूपों को distribution और auction कहते हैं।

## उद्देश्य

स्वतंत्र उत्तरदाताओं के एक समूह से सबसे अच्छा या सबसे पूर्ण उत्तर पाएँ, मोटे तौर पर उस सबसे धीमे उत्तरदाता के समय में जिसकी आप प्रतीक्षा करने को तैयार हैं, और उसे कॉलर को एक अकेले उत्तर के रूप में प्रस्तुत करें।

## समस्या

आपका checkout पृष्ठ शिपिंग विकल्प दिखाता है। दरें चार carriers से आती हैं, हर एक की अपनी API: एक तेज़ और विश्वसनीय है, एक सोमवार को धीमा है, एक कभी-कभी time out होता है, और एक क्षेत्रीय carrier केवल कुछ डाक कोड की सेवा करता है। ग्राहक को एक सेकंड से कम में सबसे सस्ते और सबसे तेज़ विकल्प दिखने चाहिए, उस carrier की प्रतीक्षा किए बिना जिसका दिन ख़राब चल रहा है।

carriers को एक के बाद एक कॉल करना उनकी latencies जोड़ता है: 300 + 450 + 900 + 200 मिलीसेकंड लगभग दो सेकंड है, और एक अकेला timeout इसे और बुरा बनाता है। केवल अपने पसंदीदा carrier को कॉल करना पैसा मेज़ पर छोड़ता है। आपको उन सभी से एक ही समय पूछना है, तय करना है कि कितनी देर प्रतीक्षा करें, और जो उत्तर वापस आए उन्हें चुनना या मिलाना है, देर से या लापता उत्तरों को एक त्रुटि के बजाय एक सामान्य परिणाम मानते हुए।

वही आकार बैंकों से पूछने वाले ऋण दलालों, एयरलाइनों से पूछने वाली उड़ान खोज, index shards से पूछने वाले एक search engine, और आपूर्तिकर्ताओं से बोलियाँ इकट्ठा करने वाले एक मूल्य engine में दिखता है। हर मामले में अनुरोध वही है, उत्तरदाता स्वतंत्र हैं, और उत्तर उनके कई उत्तरों पर निर्भर है।

## संदर्भ और प्रभावी कारक

- **उत्तरदाता स्वतंत्र हैं और समानांतर में चलते हैं।** कुल latency सबसे धीमे प्रतीक्षित उत्तर के क़रीब होनी चाहिए, योग के नहीं।
- **उत्तरदाता गति और विश्वसनीयता में भिन्न हैं।** सबसे धीमे की प्रतीक्षा का मतलब है आपकी [tail latency](https://en.wikipedia.org/wiki/Tail_latency) उनमें सबसे ख़राब है।
- **हर उत्तर की ज़रूरत नहीं।** अक्सर चार में से तीन quotes एक अच्छी क़ीमत चुनने के लिए पर्याप्त हैं।
- **प्राप्तकर्ताओं का समूह ज्ञात या खुला हो सकता है।** कभी आप carriers चुनते हैं; कभी कोई भी इच्छुक आपूर्तिकर्ता बोली लगा सकता है।
- **उत्तर सहसंबंधित होने चाहिए।** एक संदेश-आधारित सिस्टम में, कई अनुरोधों के उत्तर एक चैनल साझा करते हैं और उन्हें सही अनुरोध से मिलाना होगा।
- **लागत fan-out के साथ बढ़ती है।** हर अनुरोध N कॉल, N बिल, और साझा infrastructure पर N गुना भार में गुणा होता है।

## समाधान

काम को एक scatter चरण और एक gather चरण में विभाजित करें, एक correlation identifier और एक पूर्णता नीति से जुड़े।

1. **Scatter।** अनुरोध को एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) दें और उसे हर प्राप्तकर्ता को भेजें। दो रूप हैं:
   - **Distribution**: एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) अनुरोध को प्राप्तकर्ताओं के एक ज्ञात, चुने समूह को भेजता है। आप नियंत्रित करते हैं कि किससे पूछा जाए और जानते हैं कि कितने उत्तरों की अपेक्षा करें।
   - **Auction**: एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) अनुरोध को जो भी सदस्यता ले उसे प्रसारित करता है। प्राप्तकर्ता अनुरोधकर्ता को बदले बिना जुड़ सकते हैं, लेकिन अब आप नहीं जानते कि कितने उत्तरों की अपेक्षा करें।
2. **उत्तर।** हर प्राप्तकर्ता correlation identifier कॉपी करते हुए एक साझा उत्तर चैनल (एक [रिटर्न एड्रेस](../रिटर्न-एड्रेस/)) पर उत्तर देता है।
3. **Gather।** एक [एग्रीगेटर](../एग्रीगेटर/) correlation identifier से उत्तर इकट्ठा करता है और एक पूर्णता नीति से तय करता है कि उसके पास कब पर्याप्त है: सभी की प्रतीक्षा, एक समय-सीमा, पहला स्वीकार्य उत्तर, या एक पर्याप्त अच्छे उत्तर के लिए जल्दी रिलीज़ के साथ एक समय-सीमा।
4. **जोड़ें।** aggregator सबसे अच्छा उत्तर चुनता है, उन्हें मिलाता है, या उन सभी को लौटाता है, और मूल अनुरोधकर्ता को एक उत्तर भेजता है।

प्रतिभागी हैं अनुरोधकर्ता, scatter तंत्र, प्राप्तकर्ता, उत्तर चैनल, अपनी पूर्णता नीति और जोड़ने वाले फ़ंक्शन के साथ aggregator, और अंतिम उत्तर।

Scatter-Gather को तीन पड़ोसियों से भ्रमित करना आसान है। एक [कंपोज़्ड मैसेज प्रोसेसर](../कंपोज़्ड-मैसेज-प्रोसेसर/) एक संदेश के *अलग भाग* अलग processors को भेजता है, जबकि scatter-gather *एक ही अनुरोध* कई को भेजता है। [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) एक ही अनुरोध एक ही सर्विस की replicas को भेजते हैं और पहला उत्तर लेते हैं, केवल latency घटाने के लिए, जबकि scatter-gather अलग उत्तर देने वाले उत्तरदाताओं से पूछता है और उनकी तुलना करता है। [API कंपोज़िशन](../api-कंपोज़िशन/) एक उत्तर जोड़ने के लिए अलग queries से कई सर्विस को कॉल करता है, जो एक quote auction के बजाय एक composed message processor के क़रीब है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Checkout
    participant SG as Scatter-Gather
    participant A as Carrier A
    participant B as Carrier B
    participant D as Carrier C
    C->>SG: rate request (correlation 9f3)
    par scatter
        SG->>A: quote 9f3
        SG->>B: quote 9f3
        SG->>D: quote 9f3
    end
    A-->>SG: 12.40 USD, 3 days
    D-->>SG: 9.95 USD, 5 days
    Note over SG: deadline reached, B still pending
    SG->>B: cancel
    SG-->>C: best options from A and C
```

Checkout एक दर अनुरोध भेजता है। scatter-gather उसे समानांतर में तीन carriers को भेजता है। दो समय-सीमा के भीतर उत्तर देते हैं; तीसरा अभी लंबित है, इसलिए उसका अनुरोध रद्द किया जाता है और उसकी अनुपस्थिति दर्ज की जाती है। gather क़दम अपने पास के विकल्प, क्रमबद्ध, लौटाता है। Checkout कभी अलग carriers से नहीं निपटता।

## उदाहरण

यह एक अनुरोध-समय scatter-gather है, सर्विस कोड में सबसे आम रूप: अनुरोधकर्ता प्रतीक्षा करता है, इसलिए gather स्टेट कॉल की अवधि के लिए memory में रहती है। फ़ंक्शन एक कठोर समय-सीमा, उत्तरों की एक न्यूनतम संख्या, और एक वैकल्पिक “पर्याप्त अच्छा” टेस्ट सपोर्ट करता है जो जल्दी रिलीज़ करता है।

```typescript
export interface Responder<Q, A> {
  name: string;
  ask(request: Q, signal: AbortSignal): Promise<A>;
}

export interface GatherPolicy<A> {
  deadlineMs: number;
  minReplies: number;                   // fewer than this at the deadline counts as failure
  goodEnough?: (reply: A) => boolean;   // release early when a reply is this good
}

export interface Gathered<A> {
  replies: { responder: string; reply: A; elapsedMs: number }[];
  failed: { responder: string; reason: string }[];
  timedOut: string[];
}

export class NotEnoughRepliesError extends Error {
  constructor(public readonly gathered: Gathered<unknown>, needed: number) {
    super(`only ${gathered.replies.length} of ${needed} required replies arrived`);
    this.name = "NotEnoughRepliesError";
  }
}

export function scatterGather<Q, A>(
  request: Q,
  responders: readonly Responder<Q, A>[],
  policy: GatherPolicy<A>,
): Promise<Gathered<A>> {
  const controller = new AbortController();
  const started = performance.now();
  const gathered: Gathered<A> = { replies: [], failed: [], timedOut: [] };
  const pending = new Set(responders.map((r) => r.name));

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      gathered.timedOut = [...pending];
      controller.abort(); // cancel whatever is still in flight
      if (gathered.replies.length >= policy.minReplies) resolve(gathered);
      else reject(new NotEnoughRepliesError(gathered, policy.minReplies));
    };
    const timer = setTimeout(finish, policy.deadlineMs);

    for (const responder of responders) {
      responder
        .ask(request, controller.signal)
        .then((reply) => {
          if (settled) return;
          gathered.replies.push({ responder: responder.name, reply, elapsedMs: performance.now() - started });
          if (policy.goodEnough?.(reply)) finish();
        })
        .catch((error: unknown) => {
          if (!settled) gathered.failed.push({ responder: responder.name, reason: String(error) });
        })
        .finally(() => {
          pending.delete(responder.name);
          if (pending.size === 0) finish();
        });
    }
  });
}
```

शिपिंग-दर उपयोग मामला। carriers पहले फ़िल्टर किए जाते हैं (distribution रूप: आप चुनते हैं किससे पूछें), फिर 800 मिलीसेकंड की समय-सीमा के साथ समानांतर में पूछे जाते हैं। एक मुफ़्त-शिपिंग ऑफ़र प्रतीक्षा रोकने के लिए पर्याप्त अच्छा है।

```typescript
interface RateRequest {
  correlationId: string;
  originPostalCode: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
}

interface RateQuote {
  carrier: string;
  service: string;
  priceCents: number;
  currency: "USD";
  transitDays: number;
}

interface CarrierClient extends Responder<RateRequest, RateQuote[]> {
  serves(request: RateRequest): boolean;
}

declare const carriers: CarrierClient[];

export async function shippingOptions(request: RateRequest): Promise<RateQuote[]> {
  const eligible = carriers.filter((c) => c.serves(request));

  try {
    const gathered = await scatterGather(request, eligible, {
      deadlineMs: 800,
      minReplies: 1,
      goodEnough: (quotes) => quotes.some((q) => q.priceCents === 0 && q.transitDays <= 3),
    });

    if (gathered.timedOut.length > 0 || gathered.failed.length > 0) {
      console.info("partial carrier response", {
        correlationId: request.correlationId,
        timedOut: gathered.timedOut,
        failed: gathered.failed.map((f) => f.responder),
      });
    }

    return gathered.replies
      .flatMap((r) => r.reply)
      .sort((a, b) => a.priceCents - b.priceCents || a.transitDays - b.transitDays)
      .slice(0, 5);
  } catch (error) {
    if (error instanceof NotEnoughRepliesError) {
      return [{ carrier: "house", service: "standard", priceCents: 899, currency: "USD", transitDays: 7 }]; // flat-rate fallback
    }
    throw error;
  }
}
```

मायने रखने वाले विवरण: abort signal उत्तर तय होते ही चल रहे carrier कॉल रद्द करता है, ताकि आप उस काम के लिए भुगतान न करते रहें जिसे कोई नहीं पढ़ेगा; time out हुए carriers विफल वालों से अलग रिपोर्ट किए जाते हैं, क्योंकि “धीमा” और “टूटा” अलग सुधार माँगते हैं; और जब कोई समय पर उत्तर नहीं देता तो कॉलर के पास एक [फ़ॉलबैक](../फ़ॉलबैक/) है।

एक asynchronous, संदेश-आधारित वर्ज़न में, वही क़दम infrastructure बन जाते हैं: अनुरोधकर्ता एक correlation ID और एक उत्तर चैनल के साथ अनुरोध प्रकाशित करता है, एक प्राप्तकर्ता सूची या topic उसे फैलाता है, और एक टिकाऊ aggregator ([एग्रीगेटर](../एग्रीगेटर/) उदाहरण देखें) उत्तर इकट्ठा करता है और `setTimeout` के बजाय एक timer से समय-सीमा लागू करता है।

## कब उपयोग करें

- कई स्वतंत्र उत्तरदाता हर एक एक ही अनुरोध का उत्तर दे सकते हैं, और सबसे अच्छा उत्तर उनके उत्तरों की तुलना या मिलाने पर निर्भर है।
- आप प्रतिस्पर्धी quotes, बोलियाँ, या ऑफ़र चाहते हैं: शिपिंग दरें, ऋण दरें, आपूर्तिकर्ता मूल्य, विज्ञापन बोलियाँ।
- डेटा shards या क्षेत्रों में विभाजित है, और एक query को हर एक से पूछना और परिणाम मिलाना होगा।
- आप चाहते हैं कि कुल latency सबसे धीमे प्रतीक्षित उत्तरदाता का अनुसरण करे, सभी उत्तरदाताओं के योग का नहीं।
- आप परिभाषित कर सकते हैं कि “पर्याप्त उत्तर” का क्या मतलब है: उन सभी, एक न्यूनतम गिनती, एक समय-सीमा, या एक पर्याप्त अच्छा उत्तर।

## कब उपयोग न करें

- आपको केवल एक उत्तर चाहिए और कोई भी replica उसे दे सकती है। एक को भेजें, या अगर tail latency समस्या है तो [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) उपयोग करें।
- हर उत्तरदाता को संदेश का एक अलग भाग चाहिए। वह एक [कंपोज़्ड मैसेज प्रोसेसर](../कंपोज़्ड-मैसेज-प्रोसेसर/) है।
- क़दम एक-दूसरे के परिणामों पर निर्भर हैं, इसलिए वे समानांतर में नहीं चल सकते। एक क्रम, एक [रूटिंग स्लिप](../रूटिंग-स्लिप/), या एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) उपयोग करें।
- उत्तरदाता महँगे या दर-सीमित हैं और fan-out लागत को उससे आगे गुणा करेगा जितना बेहतर उत्तर का मूल्य है। एक छोटे, समझदार उपसमूह से पूछें।
- आपको उत्तरदाताओं के पार atomic, सब-या-कुछ-नहीं परिणाम चाहिए। scatter-gather उत्तर इकट्ठा करता है; यह commits का समन्वय नहीं करता। वह एक [सागा](../सागा/) या एक transaction protocol का काम है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| latency सबसे धीमे प्रतीक्षित उत्तरदाता के क़रीब आती है, योग के नहीं | fan-out भार और लागत को प्राप्तकर्ताओं की संख्या से गुणा करता है |
| कई स्रोतों की तुलना से बेहतर उत्तर | पूरे की tail latency कम से कम सबसे ख़राब प्रतीक्षित उत्तरदाता जितनी है |
| समय-सीमाओं और न्यूनतम के साथ धीमे या विफल उत्तरदाताओं को सहता है | आंशिक परिणाम सामान्य हैं और हर कॉलर को उन्हें संभालना होगा |
| distribution रूप नियंत्रण देता है; auction रूप खुलापन देता है | auction रूप नहीं जान सकता कि कितने उत्तरों की अपेक्षा करे |
| अनुरोधकर्ता एक अनुरोध और एक उत्तर देखता है | correlation, रद्दीकरण, और एकत्रीकरण स्टेट जटिलता जोड़ते हैं |

केंद्रीय तनाव पूर्णता और latency के बीच है, fan-out से तीखा। अगर दस उत्तरदाताओं में से हर एक एक प्रतिशत समय धीमा है, तो सभी दस की प्रतीक्षा का मतलब है मोटे तौर पर दस में से एक अनुरोध धीमा है, एक बिंदु जिसे Dean और Barroso “The Tail at Scale” में ज़ोर से रखते हैं। आप जितने अधिक उत्तरदाताओं से पूछते हैं, उतनी अधिक संभावना है कि आप किसी की प्रतीक्षा कर रहे हैं। इसलिए पहले से तय करें कि उत्तर का क्या मूल्य है: उपयोगकर्ता के धैर्य से एक समय-सीमा, बिज़नेस की एक उपयोगी उत्तर की परिभाषा से एक न्यूनतम सेट करें, और स्वीकार करें कि सबसे अच्छा quote कभी-कभी गिने जाने के लिए बहुत देर से आता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक समय-सीमा सेट करें।** एक के बिना scatter-gather हर उत्तरदाता की सबसे ख़राब latency हमेशा के लिए विरासत में लेता है। इसे प्रति-कॉल [टाइमआउट](../टाइमआउट/) और रद्दीकरण के साथ जोड़ें ताकि छोड़े गए कॉल संसाधन ख़र्च करना बंद करें।
- **आंशिक परिणाम स्पष्ट रूप से रिपोर्ट करें।** उत्तर के साथ लौटाएँ कि कौन से उत्तरदाता time out या विफल हुए। प्रति उत्तरदाता उन दरों की निगरानी करें; 30 प्रतिशत समय time out होने वाला carrier एक विक्रेता बातचीत है, tuning समस्या नहीं।
- **fan-out सीमित करें।** scatter करने से पहले प्राप्तकर्ता फ़िल्टर करें (केवल गंतव्य की सेवा करने वाले carriers), और जब प्राप्तकर्ता सूची बड़ी हो सकती है तो समवर्तिता की सीमा लगाएँ।
- **उत्तरदाताओं की रक्षा करें।** पाँच सर्विस पर scatter करने वाला एक लोकप्रिय पृष्ठ एक उपयोगकर्ता अनुरोध को पाँच backend अनुरोधों में बदलता है। दोहराने योग्य अनुरोधों के लिए caching और प्रति उत्तरदाता एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) जोड़ें ताकि एक मृत वाला प्रतीक्षित होने के बजाय छोड़ा जाए।
- **asynchronous वर्ज़न में सहसंबंधित करें।** एक साझा चैनल पर उत्तरों को correlation ID ढोना होगा, और aggregator को पहले से पूरे हुए अनुरोधों के उत्तर अनदेखे करने होंगे।
- **Auction रूप: अज्ञात गिनतियों की योजना बनाएँ।** publish-subscribe scattering के साथ आप “सभी” की प्रतीक्षा नहीं कर सकते, इसलिए एक समय-सीमा या एक “पहला पर्याप्त अच्छा” नियम उपयोग करें।
- **नियंत्रणीय नक़लियों से टेस्ट करें।** कॉन्फ़िगर करने योग्य विलंब के बाद उत्तर देने, विफल होने, या कभी उत्तर न देने वाले उत्तरदाता पूर्णता लॉजिक की हर शाखा को टेस्ट योग्य बनाते हैं।

## ज्ञात उपयोग

- स्प्रिंग इंटीग्रेशन का `ScatterGatherHandler` एक publish-subscribe चैनल (auction) या recipient list router (distribution) को एक एकत्रीकरण handler के साथ जोड़ता है।
- अपाचे कैमल scatter-gather को अपनी recipient list या multicast और एक एकत्रीकरण रणनीति के संयोजन के रूप में दस्तावेज़ित करता है।
- म्यूलसॉफ़्ट का Scatter-Gather router एक संदेश को समवर्ती रूप से कई routes पर भेजता है और उनके परिणामों को एक अकेले संदेश में इकट्ठा करता है।
- एडब्ल्यूएस Step Functions की Parallel स्टेट निश्चित शाखाएँ समवर्ती रूप से चलाती है और उनके परिणामों का एक array आउटपुट करती है; एज़्योर Durable Functions वही विचार fan-out/fan-in पैटर्न के रूप में दस्तावेज़ित करता है।
- वितरित search engines हर shard को एक query भेजते हैं और प्रति-shard शीर्ष परिणाम मिलाते हैं, वह आकार जिसका Dean और Barroso “The Tail at Scale” में विश्लेषण करते हैं।

## संबंधित पैटर्न

- [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/): distribution रूप का scatter आधा।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): auction रूप का scatter आधा।
- [एग्रीगेटर](../एग्रीगेटर/): gather आधा; पूर्णता और जोड़ने के नियम देता है।
- [कंपोज़्ड मैसेज प्रोसेसर](../कंपोज़्ड-मैसेज-प्रोसेसर/): एक संदेश विभाजित करता है और अलग भाग अलग processors को भेजता है।
- [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/): tail latency घटाने के लिए एक अनुरोध को समकक्ष replicas पर दोहराता है और पहला उत्तर रखता है।
- [API कंपोज़िशन](../api-कंपोज़िशन/): अलग सर्विस को अलग queries का एक उत्तर में synchronous संयोजन।
- [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/): fan-out और fan-in का in-process, गणना-उन्मुख पूर्वज।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): asynchronous कार्यान्वयनों में उत्तरों को उनके अनुरोध से मिलाता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। “Scatter-Gather” पैटर्न और ऋण दलाल उदाहरण। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Scatter-Gather”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Gregor Hohpe और Bobby Woolf, “Composed Messaging Example” (ऋण दलाल), Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ComposedMessagingExample.html>
- Jeffrey Dean और Luiz André Barroso, “The Tail at Scale”, *Communications of the ACM* 56(2), 2013। <https://doi.org/10.1145/2408776.2408794>
- Spring Integration संदर्भ, “Scatter-Gather”। <https://docs.spring.io/spring-integration/reference/scatter-gather.html>
- Apache Camel दस्तावेज़ीकरण, “Scatter-Gather”। <https://camel.apache.org/components/latest/eips/scatter-gather.html>
- MuleSoft दस्तावेज़ीकरण, “Scatter-Gather Router”। <https://docs.mulesoft.com/mule-runtime/latest/scatter-gather-concept>
- AWS दस्तावेज़ीकरण, “Parallel workflow state”, AWS Step Functions Developer Guide। <https://docs.aws.amazon.com/step-functions/latest/dg/state-parallel.html>
- Microsoft, “What are Durable Functions?” (fan-out/fan-in पैटर्न), Microsoft Learn। <https://learn.microsoft.com/en-us/azure/durable-task/durable-functions/durable-functions-overview>
