---
title: एप्लिकेशन कंट्रोलर
slug: एप्लिकेशन-कंट्रोलर
category: enterprise-application
kind: pattern
summary: स्क्रीन नेविगेशन और एप्लिकेशन प्रवाह को एक ऑब्जेक्ट में केंद्रीकृत करें जो अनुरोध और इंटरैक्शन की वर्तमान स्टेट के आधार पर तय करता है कि कौन सा डोमेन लॉजिक चलाना है और अगला कौन सा view दिखाना है।
aliases:
  - एप्लिकेशन कंट्रोलर
  - फ़्लो कंट्रोलर
  - Flow Controller
tags:
  - web
  - presentation
  - navigation
  - workflow
  - poeaa
related:
  - फ़्रंट-कंट्रोलर
  - पेज-कंट्रोलर
  - स्टेट
  - फ़ाइनाइट-स्टेट-मशीन
  - कमांड
  - मॉडल-व्यू-कंट्रोलर
  - सर्विस-लेयर
  - टेम्पलेट-व्यू
---
# एप्लिकेशन कंट्रोलर

## सारांश

एक Application Controller एक प्रस्तुति-परत ऑब्जेक्ट है जो एक इंटरैक्शन के प्रवाह का मालिक है: उपयोगकर्ता ने अभी क्या किया और वे एक प्रक्रिया में कहाँ हैं, यह दिए जाने पर, यह तय करता है कि डोमेन लॉजिक का कौन सा टुकड़ा चलाना है और अगली कौन सी स्क्रीन दिखानी है। इनपुट controllers (एक [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/) या [पेज कंट्रोलर](../पेज-कंट्रोलर/)) HTTP विवरण संभालते हैं और फिर application controller से पूछते हैं “अब क्या?”। नेविगेशन नियम handlers और templates में बिखरे रहना बंद करते हैं और एक मॉडल बन जाते हैं जिसे आप पढ़, टेस्ट, और बदल सकते हैं।

## अन्य नाम

फ़्लो कंट्रोलर। फ़्रेमवर्क अक्सर उसी चीज़ को एक flow, एक wizard, एक conversation, या एक process definition कहते हैं।

## उद्देश्य

स्क्रीन और actions का क्रम तय करने वाले लॉजिक को अनुरोध parse करने वाले कोड से और views render करने वाले कोड से अलग करें, ताकि जटिल या स्टेट-निर्भर नेविगेशन एक जगह रहे।

## समस्या

एक ऑनलाइन रिटेलर के लिए एक returns पोर्टल पर विचार करें। एक ग्राहक एक return शुरू करता है, आइटम चुनता है, और एक कारण देता है। अगर कारण “क्षतिग्रस्त” है, तो आगे बढ़ने से पहले उन्हें फ़ोटो अपलोड करनी होंगी। फिर वे एक refund या एक exchange चुनते हैं। एक exchange प्रतिस्थापन आकार या रंग चुनने की एक स्क्रीन की ओर ले जाता है; गिफ़्ट कार्ड से भुगतान किए ऑर्डर का refund भुगतान-तरीका स्क्रीन छोड़ देता है; एक निश्चित मूल्य से अधिक के ऑर्डर को return शिपिंग लेबल विकल्पों वाली एक पुष्टि स्क्रीन चाहिए। ग्राहक वापस जा सकते हैं, और फ़ोन पर वही प्रवाह उपयोग करने वाला एक सपोर्ट एजेंट फ़ोटो क़दम छोड़ सकता है।

पहले संस्करण में, हर page handler में अपना “आगे कहाँ?” लॉजिक है: कारण handler “क्षतिग्रस्त” जाँचता है और फ़ोटो पर redirect करता है, फ़ोटो handler समाधान पेज पर redirect करता है, समाधान handler भुगतान टाइप जाँचता है, इत्यादि। templates में हार्ड-कोडेड URLs वाले “वापस” लिंक हैं। अब बिज़नेस एक नियम जोड़ता है: ख़तरनाक आइटम (बैटरियाँ, एरोसोल) वापस ship नहीं किए जा सकते और उन्हें इसके बजाय एक निपटान पुष्टि चाहिए। इसे लागू करने के लिए आप पाँच handlers और तीन templates छूते हैं, और आप अब भी निश्चित नहीं कि प्रवाह से हर रास्ता वैध है, क्योंकि प्रवाह कहीं भी पूरे के रूप में मौजूद नहीं। यह redirects का एक उभरता गुण है।

## संदर्भ और प्रभावी कारक

- **स्क्रीन का क्रम स्टेट पर निर्भर है।** पहले के उत्तर, उपयोगकर्ता की भूमिका, और शामिल डोमेन ऑब्जेक्ट सभी बदलते हैं कि आगे क्या आता है।
- **प्रवाह लॉजिक न HTTP है न डोमेन लॉजिक।** यह अनुरोध parsing में नहीं आता, और डोमेन मॉडल को स्क्रीन के बारे में नहीं जानना चाहिए।
- **प्रवाह अक्सर बदलते हैं।** प्रोडक्ट टीमें क़दम जोड़ती हैं, उन्हें पुनर्क्रमित करती हैं, और शाखाएँ लाती हैं; आप चाहते हैं कि वे बदलाव स्थानीय हों।
- **दृश्यता मदद करती है।** एक प्रवाह जिसे आप एक टेबल या चित्र के रूप में छाप सकते हैं वह ऐसा है जिसकी आप बिज़नेस के साथ समीक्षा कर सकते हैं और पूरी तरह टेस्ट कर सकते हैं।
- **अप्रत्यक्षता की एक लागत है।** रैखिक या तुच्छ नेविगेशन के लिए, एक अतिरिक्त controller परत शुद्ध overhead है।
- **एक ही प्रवाह के कई front ends हो सकते हैं।** एक वेब wizard और एक एजेंट कंसोल अलग तरह render करते हुए नेविगेशन नियम साझा कर सकते हैं।

## समाधान

एक application controller लाएँ जो दो प्रकार का ज्ञान रखता है: एक इवेंट के जवाब में कौन सा डोमेन command चलाना है, और बाद में कौन सा view प्रस्तुत करना है। इनपुट controllers एक अनुरोध को एक इवेंट (उदाहरण के लिए “कारण सबमिट हुआ”) और डेटा में अनुवाद करते हैं, फिर application controller को सौंपते हैं। यह अपनी वर्तमान स्टेट देखता है, उपयुक्त command चलाता है, अगली स्टेट चुनता है, और render करने को view लौटाता है। इनपुट controller फिर वह view render करता है।

प्रतिभागी हैं:

- **इनपुट controller**: एक front controller या page controller जो अनुरोध और response यांत्रिकी संभालता है।
- **Application controller**: प्रवाह परिभाषा और वर्तमान इंटरैक्शन स्टेट रखता है, और अगला command और view तय करता है।
- **डोमेन commands**: डोमेन या [सर्विस लेयर](../सर्विस-लेयर/) के विरुद्ध ऑपरेशन (एक कारण दर्ज करो, फ़ोटो संलग्न करो, एक exchange बनाओ)। वे [कमांड](../कमांड/) पैटर्न का पालन करते हैं।
- **Views**: उपयोगकर्ता आगे क्या देखता है, नाम से पहचाना जाता है ताकि controller rendering तकनीक पर निर्भर न हो।
- **प्रवाह स्टेट**: उपयोगकर्ता इंटरैक्शन में कहाँ है, session, एक डेटाबेस, या एक token में संग्रहीत।

ऐसे प्रवाह स्वाभाविक रूप से एक [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) के रूप में मॉडल होते हैं: स्टेट स्क्रीन हैं, इवेंट उपयोगकर्ता actions हैं, और guards शाखाओं के बीच चुनते हैं। प्रवाह परिभाषा सामान्य कोड या रनटाइम पर interpret किया मेटाडेटा हो सकती है, और एक बड़े एप्लिकेशन में आमतौर पर एक विशाल के बजाय कई application controllers होते हैं, हर use case के लिए एक।

यह अपने पड़ोसियों से कैसे भिन्न है? एक front controller उत्तर देता है “यह अनुरोध कौन सा handler प्राप्त करता है?”; एक application controller उत्तर देता है “जो अभी हुआ उसे देखते हुए, आगे क्या आता है?”। [स्टेट](../स्टेट/) पैटर्न एक ऑब्जेक्ट को उसकी स्टेट के साथ अपना व्यवहार बदलने देता है; एक application controller आंतरिक रूप से State या एक स्टेट टेबल उपयोग कर सकता है, लेकिन उसका काम प्रस्तुति परत पर नेविगेशन है।

## संरचना

```mermaid
flowchart LR
    U[Browser] --> IC[Input controller]
    IC -->|event + data| AC[Application controller]
    AC -->|lookup state + event| FD[(Flow definition)]
    AC -->|run| CMD[Domain command]
    CMD --> SVC[Service layer]
    AC -->|next view name| IC
    IC -->|render| V[View]
    V --> U
```

इनपुट controller कभी नेविगेशन तय नहीं करता। यह HTTP को एक इवेंट में बदलता है और उसे सौंप देता है। application controller वर्तमान स्टेट और इवेंट के लिए संक्रमण देखता है, guarded command चलाता है, नई स्टेट दर्ज करता है, और एक model के साथ एक view नाम लौटाता है। प्रवाह परिभाषा वह डेटा है जिसे controller interpret करता है, इसलिए उसे बिना ब्राउज़र के सूचीबद्ध, चित्रित, और टेस्ट किया जा सकता है।

## उदाहरण

returns प्रवाह स्टेट की एक टेबल के रूप में परिभाषित है। हर स्टेट अपने view का नाम बताती है और, हर इवेंट के लिए, एक वैकल्पिक डोमेन action और guarded संक्रमणों की एक क्रमित सूची। controller सामान्य है और returns के बारे में कुछ नहीं जानता।

```typescript
type ReturnState =
  | "selectItems" | "reason" | "photos" | "resolution"
  | "exchangeOptions" | "hazardousDisposal" | "confirm" | "done";

type ReturnEvent = "submit" | "back";

interface ReturnDraft {
  returnId: string;
  orderTotalCents: number;
  items: { sku: string; quantity: number; hazardous: boolean }[];
  reason?: "damaged" | "wrongSize" | "changedMind";
  resolution?: "refund" | "exchange";
  actorRole: "customer" | "agent";
}

interface Transition<S extends string, M> {
  to: S;
  when?: (model: M) => boolean; // first matching transition wins
}

interface EventHandler<S extends string, M> {
  action?: (model: M, input: unknown) => Promise<M>; // domain command
  next: Transition<S, M>[];
}

interface StateDef<S extends string, E extends string, M> {
  view: string;
  on: Partial<Record<E, EventHandler<S, M>>>;
}

type FlowDefinition<S extends string, E extends string, M> = Record<S, StateDef<S, E, M>>;

class ApplicationController<S extends string, E extends string, M> {
  constructor(private readonly flow: FlowDefinition<S, E, M>) {}

  async handle(current: S, event: E, model: M, input: unknown): Promise<{ state: S; view: string; model: M }> {
    const handler = this.flow[current].on[event];
    if (!handler) throw new Error(`Event "${event}" is not allowed in state "${current}"`);

    const updated = handler.action ? await handler.action(model, input) : model;
    const transition = handler.next.find((t) => t.when?.(updated) ?? true);
    if (!transition) throw new Error(`No transition from "${current}" on "${event}"`);

    return { state: transition.to, view: this.flow[transition.to].view, model: updated };
  }
}
```

guards action के बाद चलते हैं, इसलिए वे वह उत्तर देखते हैं जो उपयोगकर्ता ने अभी दिया। returns प्रवाह स्वयं लगभग बिज़नेस विवरण जैसा पढ़ता है, और हर action एक सर्विस को सौंपता है जो वास्तविक काम करती है।

```typescript
declare const returns: {
  recordItems(id: string, input: unknown): Promise<ReturnDraft>;
  recordReason(id: string, input: unknown): Promise<ReturnDraft>;
  attachPhotos(id: string, input: unknown): Promise<ReturnDraft>;
  recordResolution(id: string, input: unknown): Promise<ReturnDraft>;
  chooseReplacement(id: string, input: unknown): Promise<ReturnDraft>;
  acknowledgeDisposal(id: string, input: unknown): Promise<ReturnDraft>;
  submit(id: string): Promise<ReturnDraft>;
};

const hasHazardous = (m: ReturnDraft) => m.items.some((i) => i.hazardous);
const needsPhotos = (m: ReturnDraft) => m.reason === "damaged" && m.actorRole === "customer";
const wantsExchange = (m: ReturnDraft) => m.resolution === "exchange";

const returnsFlow: FlowDefinition<ReturnState, ReturnEvent, ReturnDraft> = {
  selectItems: {
    view: "returns/select-items",
    on: { submit: { action: (m, i) => returns.recordItems(m.returnId, i), next: [{ to: "reason" }] } },
  },
  reason: {
    view: "returns/reason",
    on: {
      submit: {
        action: (m, i) => returns.recordReason(m.returnId, i),
        next: [{ to: "photos", when: needsPhotos }, { to: "resolution" }],
      },
      back: { next: [{ to: "selectItems" }] },
    },
  },
  photos: {
    view: "returns/photos",
    on: {
      submit: { action: (m, i) => returns.attachPhotos(m.returnId, i), next: [{ to: "resolution" }] },
      back: { next: [{ to: "reason" }] },
    },
  },
  resolution: {
    view: "returns/resolution",
    on: {
      submit: {
        action: (m, i) => returns.recordResolution(m.returnId, i),
        next: [
          { to: "hazardousDisposal", when: hasHazardous },
          { to: "exchangeOptions", when: wantsExchange },
          { to: "confirm" },
        ],
      },
      back: { next: [{ to: "photos", when: needsPhotos }, { to: "reason" }] },
    },
  },
  hazardousDisposal: {
    view: "returns/hazardous-disposal",
    on: {
      submit: {
        action: (m, i) => returns.acknowledgeDisposal(m.returnId, i),
        next: [{ to: "exchangeOptions", when: wantsExchange }, { to: "confirm" }],
      },
      back: { next: [{ to: "resolution" }] },
    },
  },
  exchangeOptions: {
    view: "returns/exchange-options",
    on: {
      submit: { action: (m, i) => returns.chooseReplacement(m.returnId, i), next: [{ to: "confirm" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  confirm: {
    view: "returns/confirm",
    on: {
      submit: { action: (m) => returns.submit(m.returnId), next: [{ to: "done" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  done: { view: "returns/done", on: {} },
};

export const returnsController = new ApplicationController(returnsFlow);
```

इनपुट controller, यहाँ एक front controller के साथ पंजीकृत एक command, केवल HTTP को एक इवेंट में अनुवाद करता है और परिणाम render करता है। प्रवाह स्टेट return ID से keyed सर्वर-पक्ष भंडारण में रहती है।

```typescript
declare const flowSessions: {
  load(returnId: string): Promise<{ state: ReturnState; model: ReturnDraft }>;
  save(returnId: string, state: ReturnState, model: ReturnDraft): Promise<void>;
};
declare function render(view: string, model: ReturnDraft): string;

async function postReturnStep(returnId: string, form: Record<string, unknown>): Promise<string> {
  const session = await flowSessions.load(returnId);
  const event: ReturnEvent = form.action === "back" ? "back" : "submit";
  const next = await returnsController.handle(session.state, event, session.model, form);
  await flowSessions.save(returnId, next.state, next.model);
  return render(next.view, next.model);
}
```

ख़तरनाक-आइटम नियम जोड़ने ने दो संक्रमण सूचियाँ छुईं और एक स्टेट जोड़ी। handler और मौजूदा templates नहीं बदले। इससे भी बेहतर, आप एक टेस्ट लिख सकते हैं जो `returnsFlow` में हर स्टेट और इवेंट पर चलता है और assert करता है कि guards के हर संयोजन के साथ `selectItems` से `done` पहुँचने योग्य है, और कोई स्टेट एक मृत अंत नहीं। यह भी देखें कि समाधान स्क्रीन से “वापस” भी एक guarded संक्रमण है: फ़ोटो क़दम छोड़ने वाले एजेंट को वापस उस पर नहीं भेजा जाता।

## कब उपयोग करें

- अगली स्क्रीन डोमेन स्टेट, पहले के उत्तरों, या उपयोगकर्ता भूमिका पर निर्भर है, और वे नियम बदल रहे हैं।
- एक ही बहु-चरणीय प्रक्रिया कई प्रवेश बिंदुओं या यूज़र इंटरफ़ेस (ग्राहक वेब, एजेंट कंसोल, मोबाइल) से पहुँचने योग्य है।
- आपको invariants तोड़े बिना “वापस”, “बाद में फिर शुरू करें”, या एक प्रक्रिया के बीच में deep links सपोर्ट करने हैं।
- आप चाहते हैं कि नेविगेशन नियम गैर-डेवलपर द्वारा एक टेबल या एक जनरेट किए चित्र के रूप में समीक्षा योग्य हों।
- page handlers में redirect लॉजिक बढ़ गया है जो दूसरे handlers में पाई गई शर्तों को दोहराता है।

## कब उपयोग न करें

- नेविगेशन सरल और अधिकांशतः स्थिर है, जैसे विवरण पेजों से लिंक करने वाला एक सूची पेज। hyperlinks पहले से एक पूरी तरह अच्छा प्रवाह तंत्र हैं।
- Single-page एप्लिकेशन जहाँ क्लाइंट नेविगेशन का मालिक है; प्रवाह लॉजिक को सर्वर-पक्ष controller के बजाय क्लाइंट router या एक क्लाइंट-पक्ष स्टेट मशीन में रखें।
- “प्रवाह” वास्तव में कई सिस्टम और दिनों के बीते समय वाली एक लंबी चलने वाली बिज़नेस प्रक्रिया है। वह एक वर्कफ़्लो या [सागा](../सागा/) चिंता है, प्रस्तुति नेविगेशन नहीं।
- डोमेन लॉजिक के विकल्प के रूप में। अगर guards मूल्य निर्धारण या पात्रता नियम encode करने लगते हैं, तो उन्हें डोमेन में ले जाएँ और guard को डोमेन से पूछने दें।
- जब एक [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/) अकेला पर्याप्त हो क्योंकि हर अनुरोध बिना शाखा के एक action और एक view से मैप होता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नेविगेशन लॉजिक एक जगह है और पूरे के रूप में समीक्षा किया जा सकता है | अनुरोध और डोमेन के बीच एक और परत |
| प्रवाह HTTP या rendering के बिना टेस्ट योग्य हैं | मेटाडेटा में प्रवाह परिभाषाएँ कोड से बह सकती हैं और टाइप सुरक्षा खो सकती हैं |
| इनपुट controllers और views सरल और पुनः उपयोग योग्य रहते हैं | सर्वर-धारित प्रवाह स्टेट scaling, back बटन, और कई tabs को जटिल बनाती है |
| कई front ends एक ही प्रवाह नियम साझा कर सकते हैं | सामान्य प्रवाह इंजन टीमों को कॉन्फ़िगरेशन में एक प्रोग्रामिंग भाषा बनाने के लिए ललचाते हैं |
| back, resume, और भूमिका-विशिष्ट शॉर्टकट को साफ़ तरीके से सपोर्ट करता है | रैखिक या hyperlink-चालित नेविगेशन के लिए अति |

केंद्रीय तनाव स्पष्ट, केंद्रीकृत प्रवाह और वेब के स्वाभाविक, विकेंद्रीकृत नेविगेशन के बीच है। हाइपरटेक्स्ट पहले से हर पेज को अगले से लिंक करने देता है, और यह अक्सर पर्याप्त है। एक application controller तब फल देता है जब लिंक स्थिर रहना बंद करते हैं: जब वे स्टेट पर निर्भर होते हैं और जब उन्हें ग़लत करने की एक लागत है। परिभाषा को टाइप्ड कोड में रखें, guards को डोमेन से सरल प्रश्न रखें, और controller को एक सामान्य वर्कफ़्लो इंजन में बदलने का विरोध करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **चुनें कि प्रवाह स्टेट कहाँ रहती है।** सर्वर session भंडारण सरल है लेकिन कई tabs के तहत टूटता है; स्टेट को URL या एक हस्ताक्षरित फ़ॉर्म फ़ील्ड में रखना प्रवाह को restarts से बचाता है और back बटन को सहन करता है।
- **हर अनुरोध पर वर्तमान स्टेट सत्यापित करें।** एक उपयोगकर्ता एक पुराना फ़ॉर्म दोबारा चला सकता है। छिपे फ़ील्ड पर भरोसा करने के बजाय उन इवेंट को अस्वीकार करें जो संग्रहीत स्टेट से वैध नहीं।
- **XML या YAML पर टाइप्ड कोड को प्राथमिकता दें।** टाइप्ड प्रवाह परिभाषाएँ compile समय पर ग़ायब views और ग़लत वर्तनी वाली स्टेट पकड़ती हैं।
- **एक चित्र जनरेट करें।** एक Mermaid या Graphviz चित्र उत्सर्जित करने के लिए परिभाषा पर चलना दस्तावेज़ीकरण को ईमानदार रखता है।
- **पूरी तरह टेस्ट करें।** प्रवाह छोटे ग्राफ़ हैं; एक टेस्ट हर स्टेट और इवेंट गिन सकता है और पहुँच-योग्यता और समाप्ति assert कर सकता है।
- **actions को इवेंट से जोड़ें, स्टेट से नहीं।** एक स्टेट कई स्क्रीन से दर्ज की जा सकती है; डेटा सबमिट करने वाले इवेंट पर action चलाना हर action को उस फ़ॉर्म से बाँधे रखता है जिसने उसका इनपुट पैदा किया।

## ज्ञात उपयोग

- Spring Web Flow बहु-चरणीय वेब वार्तालापों को स्टेट और संक्रमणों के प्रवाह के रूप में परिभाषित करता है, Spring MVC controllers से अलग।
- Struts 1 नामित forwards के साथ एक `ActionMapping` कॉन्फ़िगरेशन उपयोग करता था यह तय करने के लिए कि हर action के बाद कौन सा view आता है, application controller का एक हल्का रूप।
- JavaServer Faces नेविगेशन नियम और उसकी Faces Flows सुविधा action परिणामों को अगले view से मैप करती हैं।
- XState और समान state-chart लाइब्रेरी अक्सर wizards और checkout प्रवाहों के लिए क्लाइंट-पक्ष application controllers के रूप में उपयोग होती हैं।

## संबंधित पैटर्न

- [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/): वह अकेला प्रवेश बिंदु जो अक्सर नेविगेशन निर्णय एक application controller को सौंपता है।
- [पेज कंट्रोलर](../पेज-कंट्रोलर/): एक वैकल्पिक इनपुट controller जो एक application controller को भी सौंप सकता है।
- [स्टेट](../स्टेट/): controller के अंदर स्टेट-निर्भर व्यवहार लागू करने का एक तरीका।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/): वह मॉडल जिसका अधिकांश प्रवाह परिभाषाएँ पालन करती हैं।
- [कमांड](../कमांड/): उन डोमेन actions का आकार जिन्हें controller ट्रिगर करता है।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): application controller “controller” भूमिका को इनपुट हैंडलिंग और प्रवाह में परिष्कृत करता है।
- [सर्विस लेयर](../सर्विस-लेयर/): जहाँ commands को अपना वास्तविक काम भेजना चाहिए।
- [टेम्पलेट व्यू](../टेम्पलेट-व्यू/): controller द्वारा चुने गए view को render करने का एक आम तरीका।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 14, “Web Presentation Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Application Controller”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/applicationController.html>
- Deepak Alur, John Crupi और Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, दूसरा संस्करण, Prentice Hall, 2003, जिसमें J2EE के लिए एक Application Controller पैटर्न शामिल है।
- Martin Fowler, “GUI Architectures”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/uiArchs.html>
- Spring Web Flow प्रोजेक्ट पेज। <https://spring.io/projects/spring-webflow>
- Stately, XState दस्तावेज़ीकरण। <https://stately.ai/docs>
- David Harel, “Statecharts: A Visual Formalism for Complex Systems”, *Science of Computer Programming*, 8(3), 1987।
- Wikipedia, “Finite-state machine”। <https://en.wikipedia.org/wiki/Finite-state_machine>
