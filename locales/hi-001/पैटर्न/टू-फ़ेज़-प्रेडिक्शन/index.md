---
title: टू-फ़ेज़ प्रेडिक्शन
slug: टू-फ़ेज़-प्रेडिक्शन
category: ai-and-ml
kind: pattern
summary: एक पूर्वानुमान को एक छोटे, तेज़ model में बाँटें जो device पर चलता है और तय करता है कि क्या कुछ दिलचस्प हुआ, और cloud में एक बड़े model में जो केवल तब चलता है जब पहला हाँ कहता है।
aliases:
  - दो-चरण पूर्वानुमान
  - एज-क्लाउड विभाजित अनुमान
  - दो-चरण अनुमान
  - Two-Phase Predictions
  - Edge-cloud split inference
  - Two-stage inference
tags:
  - machine-learning
  - edge-computing
  - model-serving
  - mobile
related:
  - कैस्केड
  - स्टेटलेस-सर्विंग-फ़ंक्शन
  - बैच-सर्विंग
  - फ़ॉलबैक
  - ग्रेसफ़ुल-डिग्रेडेशन
  - निरंतर-मॉडल-मूल्यांकन
  - मॉडल-वर्ज़निंग
---
# टू-फ़ेज़ प्रेडिक्शन

## सारांश

Two-Phase Predictions एक पूर्वानुमान कार्य को दो जगहों पर दो models में बाँटता है। device (एक phone, एक camera, एक sensor) पर एक संक्षिप्त model बार-बार आने वाले, सरल प्रश्न को संभालता है, जैसे “क्या इस frame में एक व्यक्ति है?”, और ऐसा offline और सस्ते में करता है। केवल जब यह हाँ कहता है तब device विस्तृत प्रश्न के लिए input को cloud में एक बड़े, अधिक सटीक model को भेजता है। आपको on-device inference की प्रतिक्रियाशीलता और गोपनीयता और एक बड़े model की सटीकता मिलती है, हर input के लिए cloud लागत चुकाए बिना।

## अन्य नाम

एज-क्लाउड विभाजित अनुमान (edge-cloud split inference), दो-चरण अनुमान (two-stage inference), डिवाइस पर छँटाई (on-device triage)। cloud speech recognition के बाद keyword spotting सबसे परिचित उदाहरण है।

## उद्देश्य

एक मोटे निर्णय के लिए edge पर एक छोटा model चलाकर, और महँगे, विस्तृत पूर्वानुमान को केवल उन inputs के लिए एक बड़े model पर टालकर जिन्हें इसकी ज़रूरत है, सीमित परिवेशों में पूर्वानुमान परोसें।

## समस्या

आप एक smart video doorbell बना रहे हैं। ग्राहक एक सूचना चाहते हैं जो कहे कि क्या हुआ: “package पहुँचा”, “Alex दरवाज़े पर है”, “अज्ञात व्यक्ति”। जो model उन्हें अलग कर सकता है वह कुछ सौ megabytes का है, एक सेकंड से कम में चलने के लिए एक GPU चाहिए, और नए चेहरे और package प्रकार labeled होने पर हर कुछ हफ़्तों में फिर से प्रशिक्षित होता है।

doorbell में एक कम-power ARM processor, सीमित memory, और एक घरेलू Wi-Fi connection है जो कभी-कभी गिर जाता है। यह पूरे दिन प्रति सेकंड कई बार एक frame पकड़ता है। हर frame को cloud पर stream करना bandwidth और inference में एक भाग्य खर्च करेगा, स्पष्ट गोपनीयता चिंताएँ उठाएगा, और फिर भी जब भी Wi-Fi झपकता है विफल होगा। device पर बड़ा model चलाना असंभव है। इसे फ़िट करने के लिए सिकोड़ना बारीक प्रश्न पर बहुत अधिक सटीकता खर्च करेगा।

अधिकांश frames एक ख़ाली बरामदा दिखाते हैं। महँगे प्रश्न का उत्तर केवल frames के उस छोटे अंश के लिए देना है जहाँ कोई वास्तव में वहाँ है।

## संदर्भ और प्रभावी कारक

- **edge devices सीमित हैं।** memory, गणना, battery, और ताप सीमाएँ बड़े models को बाहर करती हैं।
- **connectivity रुक-रुक कर है।** device को काम करते रहना होगा, कम से कम आंशिक रूप से, जब यह cloud तक नहीं पहुँच सकता।
- **अधिकांश inputs अरुचिकर हैं।** एक wake word दिन में कुछ बार बोला जाता है; microphone लगातार audio सुनता है। स्थानीय रूप से छानना अधिकांश traffic समाप्त करता है।
- **कुछ प्रश्नों को एक बड़े model की ज़रूरत है।** बारीक classification, खुली-शब्दावली पहचान, और व्यक्तिगत परिणाम model आकार और ताज़ा data से लाभान्वित होते हैं जो केवल cloud के पास है।
- **गोपनीयता स्थानीय प्रसंस्करण के पक्ष में है।** केवल मायने रखने वाले frames या clips भेजना घर छोड़ने वाले data को घटाता है।
- **पहली प्रतिक्रिया के लिए latency मायने रखती है।** एक light का जलना या एक chime का बजना एक network round trip की प्रतीक्षा नहीं करना चाहिए।
- **दो models अलग भटकते हैं।** edge model firmware के साथ ship होता है और धीरे अपडेट होता है; cloud model साप्ताहिक बदल सकता है।

## समाधान

समस्या को एक मोटे प्रश्न और एक विस्तृत में बाँटें, और हर एक को वहाँ रखें जहाँ यह फ़िट होता है।

- **चरण 1 (edge)** उच्च recall के साथ एक सरल, आमतौर पर द्विआधारी प्रश्न का उत्तर देता है: wake word या नहीं, व्यक्ति या नहीं, विसंगति या नहीं। इसे एक छोटे architecture से बनाएँ, इसे [quantization](https://en.wikipedia.org/wiki/Quantization_(signal_processing)), pruning, या [knowledge distillation](https://en.wikipedia.org/wiki/Knowledge_distillation) से सिकोड़ें, और इसे एक on-device runtime के साथ चलाएँ। इसके threshold को tune करें ताकि यह शायद ही कभी सकारात्मक चूके; झूठे सकारात्मक केवल एक cloud call खर्च करते हैं।
- **चरण 2 (cloud)** उन inputs के लिए विस्तृत प्रश्न का उत्तर देता है जिन्हें चरण 1 पास करता है। यह एक online endpoint के पीछे एक पूर्ण-आकार model है, आमतौर पर एक [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/), और इसे स्वतंत्र रूप से फिर से प्रशिक्षित और फिर से deploy किया जा सकता है।
- **device** तय करता है कि चरण 2 को कब call करना है, उन calls की दर सीमित करता है, timeouts संभालता है, और जब cloud पहुँच से बाहर हो तो केवल-चरण-1 परिणाम पर लौटता है।

एक प्रकार दोनों चरणों को device पर चलाता है, दूसरा model केवल माँग पर loaded, या cloud model को एक offline वाले से बदलता है जो अपलोड किए data को बाद में [बैच सर्विंग](../बैच-सर्विंग/) के ज़रिए संसाधित करता है।

प्रतिभागी हैं:

- **Edge model**: device पर चलने वाला छोटा, तेज़, उच्च-recall detector।
- **Gate**: threshold और दर-सीमित तर्क जो तय करता है कि कौन से inputs चरण 2 में जाते हैं।
- **Cloud model**: network पर विस्तृत पूर्वानुमान परोसने वाला बड़ा, सटीक model।
- **Fallback handler**: जब चरण 2 अनुपलब्ध हो तो एक उपयोगी, घटा परिणाम उत्पन्न करता है।
- **Telemetry**: चरण-1 अंक और चरण-2 परिणाम दर्ज करता है, ताकि दोनों models का मूल्यांकन और फिर से training हो सके।

यह [कैस्केड](../कैस्केड/) से भिन्न है, जो एक serving परिवेश के अंदर असामान्य मामलों को route करने के लिए एक साथ प्रशिक्षित models को जोड़ता है। Two-Phase Predictions में, विभाजन इससे संचालित होता है कि models कहाँ चल सकते हैं, और दोनों चरण आमतौर पर अलग से प्रशिक्षित, deploy, और versioned होते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant Camera
    participant Edge as Edge model (device)
    participant Gate
    participant Cloud as Cloud model (endpoint)
    participant App as User notification
    Camera->>Edge: frame
    Edge->>Gate: person score
    alt score below threshold
        Gate-->>Camera: discard frame
    else score above threshold and not rate-limited
        Gate->>Cloud: frame (JPEG) with edge model version
        alt cloud answers in time
            Cloud-->>Gate: detailed label and confidence
            Gate->>App: "Package delivered"
        else timeout or offline
            Gate->>App: "Someone is at your door" (fallback)
        end
    end
```

हर frame चरण 1 से गुज़रता है, जो सस्ता है। gate उनमें से अधिकांश को गिरा देता है। पास होने वाला दुर्लभ frame चरण 2 को भेजा जाता है, edge model version जैसे metadata के साथ। अगर चरण 2 उत्तर देता है, तो user को एक सटीक सूचना मिलती है; अगर नहीं, तो user को अभी भी एक मोटी मिलती है, क्योंकि edge model पहले से जानता है कि कुछ हुआ।

## उदाहरण

यह TypeScript doorbell के application processor पर चलता है। edge model एक interface के पीछे छिपा है; व्यवहार में यह एक quantized model के साथ LiteRT (पहले TensorFlow Lite) या ONNX Runtime जैसे एक on-device runtime को लपेटता है। cloud call एक timeout के साथ `fetch` उपयोग करता है।

```typescript
export interface Frame {
  capturedAt: Date;
  jpeg: ArrayBuffer;
}

export interface EdgeDetector {
  readonly version: string;
  personScore(frame: Frame): Promise<number>; // 0..1, high recall by design
}

export type DoorEvent = "package_delivery" | "known_visitor" | "unknown_person" | "no_person";

export interface CloudPrediction {
  event: DoorEvent;
  visitorName?: string;
  confidence: number;
  modelVersion: string;
}

export interface Notifier {
  send(message: string, frame: Frame): Promise<void>;
}

export class CloudClassifier {
  constructor(
    private readonly endpoint: string,
    private readonly deviceToken: string,
  ) {}

  async classify(frame: Frame, edgeVersion: string, timeoutMs: number): Promise<CloudPrediction> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        "content-type": "image/jpeg",
        authorization: `Bearer ${this.deviceToken}`,
        "x-edge-model-version": edgeVersion,
        "x-captured-at": frame.capturedAt.toISOString(),
      },
      body: frame.jpeg,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Cloud classifier returned ${response.status}`);
    return (await response.json()) as CloudPrediction;
  }
}

export interface TwoPhaseOptions {
  triggerThreshold: number; // low on purpose: phase 1 must not miss people
  cooldownMs: number;       // at most one cloud call per visit
  cloudTimeoutMs: number;
  now?: () => number;
}

export type FrameOutcome =
  | { phase: 1; action: "ignored" | "suppressed"; score: number }
  | { phase: 2; action: "notified"; prediction: CloudPrediction }
  | { phase: 2; action: "fallback"; reason: string };

export class TwoPhaseDoorbell {
  private lastCloudCallAt = Number.NEGATIVE_INFINITY;
  private readonly now: () => number;

  constructor(
    private readonly edge: EdgeDetector,
    private readonly cloud: CloudClassifier,
    private readonly notifier: Notifier,
    private readonly options: TwoPhaseOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  async onFrame(frame: Frame): Promise<FrameOutcome> {
    const score = await this.edge.personScore(frame);
    if (score < this.options.triggerThreshold) return { phase: 1, action: "ignored", score };
    if (this.now() - this.lastCloudCallAt < this.options.cooldownMs) {
      return { phase: 1, action: "suppressed", score };
    }
    this.lastCloudCallAt = this.now();

    try {
      const prediction = await this.cloud.classify(frame, this.edge.version, this.options.cloudTimeoutMs);
      if (prediction.event !== "no_person") {
        await this.notifier.send(describe(prediction), frame);
      }
      return { phase: 2, action: "notified", prediction };
    } catch (error) {
      // Phase 1 already knows someone is there; say so rather than say nothing.
      await this.notifier.send("Someone is at your door", frame);
      return { phase: 2, action: "fallback", reason: error instanceof Error ? error.message : String(error) };
    }
  }
}

function describe(prediction: CloudPrediction): string {
  switch (prediction.event) {
    case "package_delivery":
      return "A package was delivered";
    case "known_visitor":
      return `${prediction.visitorName ?? "A familiar visitor"} is at your door`;
    case "unknown_person":
      return "Someone you don't know is at your door";
    case "no_person":
      return "";
  }
}
```

device पर इसे एक साथ जोड़ना:

```typescript
declare function loadQuantizedDetector(path: string): Promise<EdgeDetector>;
declare function frames(): AsyncIterable<Frame>;
declare const pushNotifier: Notifier;
declare function recordTelemetry(outcome: FrameOutcome): void;

const doorbell = new TwoPhaseDoorbell(
  await loadQuantizedDetector("/opt/models/person-detector-int8.tflite"),
  new CloudClassifier("https://inference.example.com/v1/doorbell:classify", "device-token-from-provisioning"),
  pushNotifier,
  { triggerThreshold: 0.35, cooldownMs: 60_000, cloudTimeoutMs: 3_000 },
);

for await (const frame of frames()) {
  const outcome = await doorbell.onFrame(frame);
  if (outcome.phase === 2) recordTelemetry(outcome); // feeds evaluation of both models
}
```

ध्यान दें कि हर चरण किसके लिए अनुकूलित है। 0.35 का edge threshold जानबूझकर कम है, लगभग कोई चूके आगंतुक न होने के लिए अतिरिक्त cloud calls का व्यापार करता है। cooldown एक visit को दर्जनों uploads उत्पन्न करने से रोकता है। cloud model की प्रतिक्रिया में इसका version शामिल है ताकि बाद का विश्लेषण त्रुटियों को सही ढंग से श्रेय दे सके, और fallback गारंटी देता है कि ग्राहक एक Wi-Fi outage के दौरान भी एक आगंतुक के बारे में सुनता है।

## कब उपयोग करें

- इनपुट एक सीमित डिवाइस पर लगातार आते हैं, और केवल एक छोटे अंश को एक विस्तृत पूर्वानुमान चाहिए।
- विस्तृत पूर्वानुमान को डिवाइस के लिए बहुत बड़ा मॉडल चाहिए, या डेटा (उपयोगकर्ता प्रोफ़ाइल, हाल के लेबल) जो केवल सर्वर के पास है।
- डिवाइस को ऑफ़लाइन होने पर आंशिक रूप से उपयोगी रहना होगा।
- बैंडविड्थ, क्लाउड अनुमान लागत, या गोपनीयता हर इनपुट को सर्वर पर भेजना अस्वीकार्य बनाते हैं।
- पहली प्रतिक्रिया (घंटी, रोशनी, जागने की ध्वनि) मिलीसेकंड के भीतर होनी चाहिए, जबकि विस्तृत उत्तर एक सेकंड ले सकता है।

## कब उपयोग न करें

- device पर एक अकेला संक्षिप्त model पहले से आपके सटीकता लक्ष्य को पूरा करता है। एक model बनाने, परीक्षण करने, और अपडेट करने में सरल है।
- device हमेशा भरपूर bandwidth के साथ online है, और inputs कम आते हैं। सब कुछ एक अकेले server-पक्ष model को भेजें।
- चरण 1 सस्ते में उच्च recall तक नहीं पहुँच सकता। अगर edge model कई सकारात्मक चूकता है, तो चरण 2 उन्हें कभी नहीं देखता और कोई cloud सटीकता उन्हें वापस नहीं ला सकती।
- सख़्त नियम device से किसी भी कच्चे input को भेजने से मना करते हैं। तब दोनों चरणों को स्थानीय रूप से चलना होगा, या आपको federated learning जैसा एक अलग डिज़ाइन चाहिए।
- मोटे और विस्तृत प्रश्न वास्तव में एक ही प्रश्न हैं; विभाजन कुछ भी छाने बिना एक दूसरा model जोड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| device पर अधिकांश inputs को छानकर bandwidth और cloud inference लागत घटाता है | एक के बजाय प्रशिक्षित, version, deploy, और निगरानी करने के लिए दो models |
| तेज़ स्थानीय प्रतिक्रिया और आंशिक offline संचालन | चरण-1 चूक चरण 2 के लिए अदृश्य और मापने में कठिन हैं |
| जहाँ सटीकता मायने रखती है वहाँ बड़ा, बार-बार फिर से प्रशिक्षित model | edge model अपडेट firmware release चक्रों पर चलते हैं और पीछे रहते हैं |
| कम कच्चा data device छोड़ता है | edge और cloud models के बीच version skew अजीब संयोजन उत्पन्न कर सकता है |
| हर चरण को इसके परिवेश के लिए स्वतंत्र रूप से अनुकूलित किया जा सकता है | विस्तृत परिणामों के लिए शुरू से अंत तक latency में एक network round trip शामिल है |

केंद्रीय तनाव चरण-1 recall बनाम लागत है। edge threshold घटाना अधिक सच्ची घटनाएँ पकड़ता है और cloud को अधिक झूठे सकारात्मक भेजता है; इसे बढ़ाना पैसा बचाता है और चुपचाप ऐसी घटनाएँ गिराता है जिन्हें कोई कभी नहीं देखेगा। क्योंकि चरण 2 उसका मूल्यांकन नहीं कर सकता जो इसे कभी नहीं मिलता, आपको चरण-1 चूकों का जानबूझकर माप चाहिए: labeling के लिए अस्वीकृत inputs का एक छोटा अंश (user सहमति के साथ) नमूना करें, या दर्ज data के साथ आवधिक offline audits चलाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **चरण 1 को recall के लिए डिज़ाइन करें, सटीकता के लिए नहीं।** प्रतिनिधि device data पर एक precision-recall वक्र से इसका threshold चुनें, 99 प्रतिशत जैसे एक recall लक्ष्य के साथ।
- **payload के साथ context भेजें।** edge model version, चरण-1 अंक, और पकड़ने का समय शामिल करें ताकि चरण 2 उन्हें log कर सके और मूल्यांकन edge version द्वारा काट सके।
- **चरण 2 को चरण 1 के version से स्वतंत्र बनाएँ।** एक cloud model जो चुपचाप एक विशेष edge preprocessing चरण मान लेता है तब टूटता है जब पुराने devices बने रहते हैं। अनुबंध को version करें, और field में अभी भी हर edge version के विरुद्ध परीक्षण करें; [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) देखें।
- **offline पथ की योजना बनाएँ।** तय करें कि जब चरण 2 पहुँच से बाहर हो तो user को क्या मिलता है: एक मोटा परिणाम, बाद के लिए एक कतारबद्ध upload, या दोनों। [फ़ॉलबैक](../फ़ॉलबैक/) और [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) सोच को स्पष्ट रूप से उपयोग करें।
- **models को सावधानी से सिकोड़ें।** quantization और distillation आकार और latency घटाते हैं लेकिन अंक वितरणों को बदलते हैं, इसलिए हर रूपांतरण के बाद thresholds फिर से calibrate करें और लक्ष्य hardware पर परीक्षण करें।
- **production में दोनों चरणों को मापें।** चरण-1 झूठे सकारात्मक के लिए एक proxy के रूप में चरण-2 “कोई घटना नहीं” दरें ट्रैक करें, और चरण-1 चूकों का अनुमान लगाने के लिए त्यागे inputs का नमूना लें। [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) दोनों models पर लागू होता है।
- **edge पर दर सीमित करें।** एक दुर्व्यवहार करने वाला चरण 1 (उदाहरण के लिए, हवा में हिलती एक पेड़ की शाखा) cloud को भर सकता है। cooldowns और प्रति-device कोटा एक अकेले device को एक load test बनने से रोकते हैं।

## ज्ञात उपयोग

- वॉयस सहायक एक छोटे डिवाइस-पर [keyword spotting](https://en.wikipedia.org/wiki/Keyword_spotting) मॉडल से अपने वेक वर्ड का पता लगाते हैं और केवल तब ऑडियो को क्लाउड वाक् पहचान पर स्ट्रीम करते हैं।
- कई उपभोक्ता सुरक्षा कैमरे डिवाइस-पर गति या व्यक्ति पहचान करते हैं और समृद्ध वर्गीकरण के लिए क्लिप क्लाउड सेवाओं को भेजते हैं।
- लक्ष्मणन, रॉबिन्सन, और मन इस पैटर्न को एक डिवाइस-पर मॉडल के साथ प्रस्तुत करते हैं जो ध्वनियों की एक श्रेणी का पता लगाता है और एक क्लाउड मॉडल जो उन्हें विस्तार से वर्गीकृत करता है।
- लाइटआरटी (पहले टेंसरफ़्लो लाइट), कोर एमएल, और ओएनएनएक्स रनटाइम मोबाइल जैसे डिवाइस-पर रनटाइम बड़े पैमाने पर ऐसे सिस्टमों के चरण-1 पक्ष को चलाने के लिए मौजूद हैं।

## संबंधित पैटर्न

- [कैस्केड](../कैस्केड/): models को भी जोड़ता है, लेकिन एक परिवेश के भीतर और आमतौर पर दुर्लभ मामलों को संभालने के लिए संयुक्त रूप से प्रशिक्षित; Two-Phase Predictions deployment स्थान और संसाधन सीमाओं द्वारा बाँटता है।
- [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/): चरण-2 cloud model को host करने का सामान्य तरीका।
- [बैच सर्विंग](../बैच-सर्विंग/): एक वैकल्पिक चरण 2 जब विस्तृत परिणाम एक offline run की प्रतीक्षा कर सकते हैं।
- [फ़ॉलबैक](../फ़ॉलबैक/): device क्या करता है जब चरण 2 का समय समाप्त होता है या network बंद है।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): व्यापक डिज़ाइन दृष्टिकोण जिसे केवल-चरण-1 परिणाम व्यवहार में लाते हैं।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): दोनों चरणों को मापता है, उन चूकों सहित जो चरण 2 कभी नहीं देखता।
- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): edge और cloud models को संगत रखता है जबकि वे अलग समय-सारणियों पर अपडेट होते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 5, “Two-Phase Predictions”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Andrew G. Howard और सहयोगी, “MobileNets: Efficient Convolutional Neural Networks for Mobile Vision Applications”, 2017। <https://arxiv.org/abs/1704.04861>
- Geoffrey Hinton, Oriol Vinyals, और Jeff Dean, “Distilling the Knowledge in a Neural Network”, 2015। <https://arxiv.org/abs/1503.02531>
- Benoit Jacob और सहयोगी, “Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference”, CVPR 2018। <https://arxiv.org/abs/1712.05877>
- Google AI Edge, “LiteRT” दस्तावेज़ीकरण। <https://ai.google.dev/edge/litert>
- ONNX Runtime दस्तावेज़ीकरण। <https://onnxruntime.ai/>
- Wikipedia, “Edge computing”। <https://en.wikipedia.org/wiki/Edge_computing>
- Wikipedia, “Keyword spotting”। <https://en.wikipedia.org/wiki/Keyword_spotting>
