---
title: डायनेमिक राउटर
slug: डायनेमिक-राउटर
category: enterprise-integration
kind: pattern
summary: एक router जिसके routing नियम रन टाइम पर स्वयं गंतव्यों के नियंत्रण संदेशों द्वारा बनाए और बदले जाते हैं।
aliases:
  - डायनामिक राउटर
  - गतिशील router
  - Dynamic Router
  - Self-Configuring Router
tags:
  - messaging
  - integration
  - routing
  - runtime-configuration
related:
  - कंटेंट-आधारित-राउटर
  - मैसेज-राउटर
  - कंट्रोल-बस
  - रेसिपिएंट-लिस्ट
  - मैसेज-फ़िल्टर
  - रूटिंग-स्लिप
  - सर्विस-रजिस्ट्री
  - सेलेक्टिव-कंज़्यूमर
---
# डायनेमिक राउटर

## सारांश

एक Dynamic Router हर संदेश को उन नियमों के आधार पर एक गंतव्य तक route करता है जिनका वह मालिक नहीं। गंतव्य एक नियंत्रण चैनल पर स्वयं को घोषित करते हैं, कहते हुए “मुझे इन शर्तों से मेल खाने वाले संदेश भेजो”, और बाद में उसी तरह हट जाते हैं। router उन घोषणाओं को एक नियम आधार में रखता है और उसके विरुद्ध route करता है, इसलिए आप router को फिर से deploy किए बिना प्राप्तकर्ता जोड़, खिसका, या हटा सकते हैं।

## अन्य नाम

स्व-कॉन्फ़िगर करने वाला router (Self-Configuring Router)। कुछ फ़्रेमवर्क में “dynamic router” नाम एक अलग विचार के लिए उपयोग होता है, एक router जो रन टाइम पर एक-एक क़दम अगले hop की गणना करता है; कार्यान्वयन टिप्पणियाँ देखें।

## उद्देश्य

एक अकेले, केंद्रीय routing निर्णय की दक्षता रखें, जबकि गंतव्यों के समूह और उनकी ज़िम्मेदारियों को रन टाइम पर स्वयं गंतव्यों के नियंत्रण में बदलने दें।

## समस्या

एक logistics कंपनी क्षेत्रीय rating engines के ज़रिए शिपिंग दरों की गणना करती है: एक उत्तरी अमेरिका के लिए, एक यूरोपीय संघ के लिए, एक यूनाइटेड किंगडम के लिए, और कंपनी के विस्तार के साथ नए। अनुरोध एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) से गुज़रते हैं जिसकी नियम टेबल गंतव्य देशों को सही engine से मैप करती है।

यह तब तक काम करता रहा जब तीन engines थे। अब क्षेत्रीय टीमें अपने कार्यक्रम पर engines लॉन्च करती हैं, क्षेत्रों को विभाजित करती हैं (“कनाडा अगले मंगलवार अपने engine पर जाता है”), और migrations के दौरान अस्थायी engines चलाती हैं। हर बदलाव के लिए प्लेटफ़ॉर्म टीम के स्वामित्व वाले router के विरुद्ध एक pull request, एक deployment, और सावधान समय चाहिए ताकि router कनाडाई अनुरोधों को ऐसे engine पर न भेजे जो अभी लाइव नहीं, या उन्हें एक बंद हो चुके engine पर भेजता न रहे। एक तिमाही में दो बार, एक अनुरोध एक बंद की गई queue पर पहुँचा और वहाँ तब तक बैठा रहा जब तक एक ग्राहक ने शिकायत नहीं की।

router वह जगह बन गया है जहाँ हर क्षेत्र की release योजना टकराती है। “अब मैं कनाडा संभालता हूँ” का ज्ञान कनाडाई engine का है, लेकिन routing टेबल किसी और की है।

## संदर्भ और प्रभावी कारक

- **केंद्रीय routing कुशल है।** प्रति संदेश एक निर्णय, एक जगह लिया गया, हर प्राप्तकर्ता के ट्रैफ़िक का निरीक्षण करने और फेंकने से बचाता है।
- **केंद्रीय ज्ञान एक बाधा है।** एक router जिसे हर बार एक प्राप्तकर्ता बदलने पर संपादित करना पड़ता है, हर प्राप्तकर्ता टीम को एक release प्रक्रिया से जोड़ता है।
- **प्राप्तकर्ता अपनी क्षमताएँ जानते हैं।** engine बनाने वाली टीम जानती है कि वह क्या संभालता है और कब तैयार है।
- **प्राप्तकर्ता आते और जाते हैं।** scaling इवेंट, migrations, और विफलताएँ किसी के कॉन्फ़िगरेशन संपादित किए बिना गंतव्यों का समूह बदलती हैं।
- **नियम टकरा सकते हैं।** दो प्राप्तकर्ता एक ही संदेशों पर दावा कर सकते हैं; router को उसके लिए एक नीति चाहिए।
- **नियम आधार स्टेट है।** इसे router restarts से बचना होगा और उन प्राप्तकर्ताओं को route करते नहीं रहना चाहिए जो अलविदा कहे बिना मर गए।

## समाधान

router को दो इनपुट दें: सामान्य संदेश चैनल, और एक नियंत्रण चैनल। प्राप्तकर्ता router को नियंत्रण संदेश भेजते हैं: एक सदस्यता जो उनके चैनल का नाम देती है और उन संदेशों का वर्णन करती है जो वे चाहते हैं, और जब वे बंद होते हैं तो एक असदस्यता। router सदस्यताओं को एक नियम आधार में संग्रहीत करता है और हर आने वाले संदेश को वर्तमान नियमों के विरुद्ध मूल्यांकन करके route करता है।

प्रतिभागी हैं:

- **इनपुट चैनल**: route किए जाने वाले संदेश ढोता है।
- **नियंत्रण चैनल**: प्राप्तकर्ताओं से subscribe और unsubscribe संदेश ढोता है। यह अक्सर एक [कंट्रोल बस](../कंट्रोल-बस/) का हिस्सा होता है।
- **Dynamic router**: नियंत्रण संदेशों से नियम आधार बनाए रखता है और हर संदेश को उसके विरुद्ध route करता है।
- **नियम आधार**: (मानदंड, गंतव्य) जोड़ों का वर्तमान समूह, स्थायी रखा ताकि वह restarts से बचे।
- **प्राप्तकर्ता**: startup पर अपने मानदंडों के साथ सदस्यता लेते हैं, सदस्यताएँ समाप्त होने पर नवीनीकरण करते हैं, और shutdown पर असदस्यता लेते हैं।

क्योंकि नियम संदेशों के रूप में आते हैं, उन्हें डेटा होना चाहिए, कोड नहीं: देशों की एक सूची, एक header मान, एक प्रतिबंधित भाषा में एक expression। router उनकी व्याख्या करता है।

router को एक टकराव नीति भी चाहिए। आम विकल्प हैं पहली सदस्यता जीतती है, सबसे विशिष्ट नियम जीतता है, सबसे उच्च घोषित प्राथमिकता जीतती है, या एक अतिव्यापी सदस्यता को सीधे अस्वीकार करना। इस पैटर्न का [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) रूप एक चुनने के बजाय हर मेल खाने वाले प्राप्तकर्ता को भेजता है, जो टकरावों से बचता है जब प्रसारण स्वीकार्य हो।

अपने पड़ोसियों की तुलना में: एक Content-Based Router का एक स्थिर नियम टेबल के साथ वही routing व्यवहार है; एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) हर प्राप्तकर्ता को एक साझा चैनल फ़िल्टर करने देता है, इसलिए कोई router नहीं होता; एक [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) request/response कॉल के लिए दर्ज करता है कि सर्विस कहाँ रहती हैं, जो dynamic router के नियम आधार का synchronous चचेरा भाई है।

## संरचना

```mermaid
sequenceDiagram
    participant CA as Canada engine
    participant NA as North America engine
    participant CC as Control channel
    participant DR as Dynamic Router
    participant IN as Rate requests
    NA->>CC: subscribe(countries=US,CA,MX, channel=rates.na)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>NA: route to rates.na
    CA->>CC: subscribe(countries=CA, priority=10, channel=rates.ca)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>CA: route to rates.ca (higher priority)
```

उत्तरी अमेरिका engine पहले सदस्यता लेता है और कनाडाई अनुरोध प्राप्त करता है। जब नया कनाडा engine ऑनलाइन आता है, तो वह एक संकीर्ण नियम और एक उच्च प्राथमिकता के साथ सदस्यता लेता है, और router बिना किसी deployment के कनाडाई अनुरोध वहाँ भेजना शुरू करता है। अगर कनाडा engine असदस्यता लेता है या उसका lease समाप्त होता है, तो कनाडाई ट्रैफ़िक स्वचालित रूप से उत्तरी अमेरिका पर लौट आता है।

## उदाहरण

router सदस्यताओं को एक lease के साथ संग्रहीत करता है। प्राप्तकर्ताओं को lease समाप्त होने से पहले नवीनीकरण करना होगा, इसलिए असदस्यता लिए बिना crash होने वाला प्राप्तकर्ता अपने आप नियम आधार से ग़ायब हो जाता है।

```typescript
interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

// Rules travel as data over the control channel.
type Criteria =
  | { kind: "header-in"; header: string; values: string[] }
  | { kind: "header-equals"; header: string; value: string };

type ControlMessage =
  | { type: "subscribe"; subscriberId: string; channel: string; criteria: Criteria; priority: number; leaseMs: number }
  | { type: "unsubscribe"; subscriberId: string };

interface Subscription {
  subscriberId: string;
  channel: string;
  criteria: Criteria;
  priority: number;
  expiresAt: number;
}

function matches(criteria: Criteria, headers: Record<string, string>): boolean {
  const actual = headers[criteria.header];
  if (actual === undefined) return false;
  return criteria.kind === "header-in" ? criteria.values.includes(actual) : actual === criteria.value;
}

export class DynamicRouter<T> {
  private readonly rules = new Map<string, Subscription>();

  constructor(
    private readonly resolveChannel: (name: string) => Channel<T>,
    private readonly unroutable: Channel<T>,
    private readonly persist: (rules: Subscription[]) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {}

  async onControl(message: ControlMessage): Promise<void> {
    if (message.type === "subscribe") {
      this.rules.set(message.subscriberId, {
        subscriberId: message.subscriberId,
        channel: message.channel,
        criteria: message.criteria,
        priority: message.priority,
        expiresAt: this.now() + message.leaseMs,
      });
    } else {
      this.rules.delete(message.subscriberId);
    }
    await this.persist([...this.rules.values()]);
  }

  async route(message: Message<T>): Promise<string | undefined> {
    const now = this.now();
    const candidates = [...this.rules.values()]
      .filter((s) => s.expiresAt > now && matches(s.criteria, message.headers))
      .sort((a, b) => b.priority - a.priority || a.subscriberId.localeCompare(b.subscriberId));

    const winner = candidates[0];
    if (!winner) {
      await this.unroutable.send(message);
      return undefined;
    }
    await this.resolveChannel(winner.channel).send(message);
    return winner.subscriberId;
  }

  restore(saved: Subscription[]): void {
    for (const s of saved) this.rules.set(s.subscriberId, s);
  }
}
```

हर rating engine startup पर सदस्यता लेता है, अपने lease के एक अंश पर एक timer से नवीनीकरण करता है, और graceful shutdown पर असदस्यता लेता है। router स्वयं कभी क्षेत्रों के बारे में नहीं सीखता; वह केवल headers, प्राथमिकताएँ, और चैनल नाम जानता है।

```typescript
interface RateRequest { shipmentId: string; weightGrams: number; destinationCountry: string }

// Router process
const router = new DynamicRouter<RateRequest>(
  (name) => channel<RateRequest>(name),
  channel<RateRequest>("rates.unroutable"),
  (rules) => ruleStore.save("rate-router", rules),
);
router.restore(await ruleStore.load("rate-router"));
subscribe<ControlMessage>("rates.router.control", (m) => router.onControl(m.body));
subscribe<RateRequest>("rates.requests", async (m) => {
  await router.route(m);
});

// Canada rating engine process
const control = channel<ControlMessage>("rates.router.control");
const LEASE_MS = 30_000;

async function announce(): Promise<void> {
  await control.send({
    headers: {},
    body: {
      type: "subscribe",
      subscriberId: "rating-engine-ca",
      channel: "rates.ca",
      criteria: { kind: "header-in", header: "destination-country", values: ["CA"] },
      priority: 10,
      leaseMs: LEASE_MS,
    },
  });
}

await announce();
const renewal = setInterval(() => void announce(), LEASE_MS / 3);

process.once("SIGTERM", async () => {
  clearInterval(renewal);
  await control.send({ headers: {}, body: { type: "unsubscribe", subscriberId: "rating-engine-ca" } });
});

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const ruleStore: {
  save(key: string, rules: Subscription[]): Promise<void>;
  load(key: string): Promise<Subscription[]>;
};
```

एक header (`destination-country`) पर routing नियम मूल्यांकन को सस्ता और router को हर संदेश body के फ़ॉर्मेट से स्वतंत्र रखता है। subscriber ID पर निर्धारक टाई-ब्रेक का मतलब है कि एक ही नियम आधार वाले दो routers एक ही चुनाव करते हैं, जो मायने रखता है अगर आप एक से अधिक router इंस्टेंस चलाते हैं।

## कब उपयोग करें

- प्राप्तकर्ता अक्सर जोड़े, हटाए, या फिर से दायरे में लाए जाते हैं, और उनके मालिकों को router बदले बिना ऐसा करने में सक्षम होना चाहिए।
- आप फिर भी प्रति संदेश एक अकेला routing निर्णय चाहते हैं, हर प्राप्तकर्ता के एक साझा stream का निरीक्षण करने के बजाय।
- प्राप्तकर्ता सरल, डेटा-चालित मानदंडों में वर्णन कर सकते हैं कि वे क्या संभालते हैं।
- आप migrations या क्रमिक हस्तांतरण चलाते हैं जहाँ संदेशों के एक उपसमूह की ज़िम्मेदारी एक प्राप्तकर्ता से दूसरे पर जाती है।
- आपके पास पहले से एक नियंत्रण चैनल या [कंट्रोल बस](../कंट्रोल-बस/) है और आप चाहते हैं कि routing उसमें भाग ले।

## कब उपयोग न करें

- गंतव्यों का समूह छोटा और स्थिर है। एक समीक्षित नियम टेबल वाला [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) सरल और समझने में आसान है।
- प्राप्तकर्ता भरोसेमंद नहीं हैं। नियंत्रण संदेश भेज सकने वाला कोई भी घटक ट्रैफ़िक को अपनी ओर मोड़ सकता है, इसलिए नियंत्रण चैनल को ऐसा प्रमाणीकरण और प्राधिकरण चाहिए जो शायद आपके पास न हो।
- नियमों को मनमाना कोड चाहिए। एक चैनल पर निष्पादन योग्य predicates भेजना एक सुरक्षा और versioning समस्या है।
- broker पहले से प्रति-सदस्यता फ़िल्टर सपोर्ट करता है। प्राप्तकर्ताओं को एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) या broker सदस्यता नियमों से फ़िल्टर करने देना एक कस्टम router के बिना समान decoupling हासिल करता है।
- आपको एक ही संदेश को हर इच्छुक प्राप्तकर्ता तक पहुँचाना है। एक publish-subscribe चैनल या एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्राप्तकर्ता router deployments के बिना routing बदलते हैं | routing व्यवहार अब source control में दृश्यमान नहीं |
| प्रति संदेश अकेला, कुशल routing निर्णय | नियम आधार स्टेट है जिसे स्थायी, replicate, और समाप्त करना होगा |
| crash हुए प्राप्तकर्ता leases के साथ स्वचालित रूप से हट जाते हैं | lease समय ऐसी खिड़कियाँ बनाता है जहाँ संदेश एक मृत प्राप्तकर्ता को या कहीं नहीं जाते |
| प्राथमिकताओं के ज़रिए क्रमिक हस्तांतरण सपोर्ट करता है | टकराती सदस्यताओं को एक स्पष्ट, दस्तावेज़ित नीति चाहिए |
| एक control bus और service discovery के साथ स्वाभाविक रूप से फ़िट होता है | नियंत्रण चैनल एक सुरक्षा-संवेदनशील हमला सतह है |

केंद्रीय तनाव लचीलेपन और पूर्वानुमेयता के बीच है। एक स्थिर router की समीक्षा की जा सकती है: फ़ाइल खोलें, और आप जानते हैं कि एक संदेश कहाँ जाता है। एक dynamic router का व्यवहार इस पर निर्भर है कि सबसे हाल में कौन सी सदस्यताएँ आईं, जो migrations के दौरान शक्तिशाली और घटनाओं के दौरान भ्रमित करने वाला है। दृश्यता से क्षतिपूर्ति करें। वर्तमान नियम आधार को एक admin endpoint के ज़रिए उजागर करें, हर सदस्यता बदलाव लॉग करें, और दर्ज करें कि किस नियम ने हर संदेश को route किया (उदाहरण के लिए [मैसेज हिस्ट्री](../मैसेज-हिस्ट्री/) के साथ), ताकि “यह वहाँ क्यों गया?” का एक उत्तर हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल असदस्यता संदेश नहीं, leases उपयोग करें।** प्रक्रियाएँ अलविदा कहे बिना crash होती हैं। नवीनीकृत न होने वाली सदस्यताओं को समाप्त करना नियम आधार को ईमानदार रखता है।
- **नियम आधार स्थायी रखें।** एक restart के बाद, एक ख़ाली नियम आधार वाला router प्राप्तकर्ताओं के नवीनीकरण तक सब कुछ route न हो सकने वाले चैनल पर भेजता है। भंडारण से पुनर्स्थापित करें, या प्राप्तकर्ताओं से तब फिर से घोषणा करवाएँ जब router संकेत दे कि वह restart हुआ है।
- **टाई-ब्रेकिंग को निर्धारक बनाएँ।** प्राथमिकता से, फिर एक स्थिर key से sort करें, ताकि कई router इंस्टेंस सहमत हों।
- **नियंत्रण चैनल सुरक्षित करें।** सदस्यों को प्रमाणित करें और सीमित करें कि हर एक किन चैनलों और मानदंडों पर दावा कर सकता है।
- **मानदंड सरल रखें।** header समानता, समूह सदस्यता, और prefixes अधिकांश मामले कवर करते हैं और सत्यापित करना आसान हैं। जब तक ज़रूरत न हो एक सामान्य expression भाषा से बचें।
- **नाम टकराव जानें।** Apache Camel का मूल “Dynamic Router” EIP अगले endpoint की बार-बार गणना करता है जब तक वह null न लौटाए, जो एक गतिशील [रूटिंग स्लिप](../रूटिंग-स्लिप/) जैसा अधिक व्यवहार करता है। Camel का अलग Dynamic Router घटक, अपने नियंत्रण चैनल के साथ, यहाँ वर्णित पैटर्न से मेल खाता है।
- **सदस्यता races टेस्ट करें।** एक संदेश route होते समय आने वाली सदस्यता, एक हस्तांतरण के बीच समाप्त होने वाला lease, और एक ही key पर दावा करने वाले दो सदस्यों का अनुकरण करें।

## ज्ञात उपयोग

- अपाचे कैमल का Dynamic Router घटक (Camel 3.15 से उपलब्ध) प्रतिभागियों को एक predicate और एक endpoint URI के साथ एक नियंत्रण चैनल पर सदस्यता और असदस्यता लेने देता है, पैटर्न का बारीकी से पालन करते हुए।
- स्प्रिंग इंटीग्रेशन routers रन टाइम पर अपने चैनल मैपिंग बदल सकते हैं, एक control bus के ज़रिए सहित, जिन्हें उसका दस्तावेज़ीकरण dynamic routers कहता है।
- सर्विस meshes और Envoy जैसे proxies रन टाइम पर discovery APIs (xDS protocol) के ज़रिए routing कॉन्फ़िगरेशन प्राप्त करते हैं, इसलिए सर्विस के पंजीकरण और अपंजीकरण के साथ routes बदलते हैं; यह अनुरोध ट्रैफ़िक पर लागू वही विचार है।

## संबंधित पैटर्न

- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): स्थिर वर्ज़न, router के स्वामित्व वाली एक नियम टेबल के साथ।
- [मैसेज राउटर](../मैसेज-राउटर/): routing घटकों का सामान्य परिवार।
- [कंट्रोल बस](../कंट्रोल-बस/): वह प्रबंधन चैनल जिसके ज़रिए सदस्यताएँ आमतौर पर यात्रा करती हैं।
- [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/): उसी तरह गतिशील बनाया जा सकता है, हर मेल खाने वाले सदस्य को भेजते हुए।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): जो हर प्राप्तकर्ता को एक router के बिना चाहिए होगा; सदस्यताएँ केंद्रीय रूप से रखे फ़िल्टर हैं।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): पहले से एक पूरे route की गणना करता है और उसे संदेश से जोड़ता है।
- [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/): एक स्व-अनुरक्षित नियम आधार का request/response समकक्ष।
- [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/): उनके नियमों को एक router में इकट्ठा करने के बजाय निर्णय को प्राप्तकर्ताओं पर धकेलता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Dynamic Router और उसका नियंत्रण चैनल परिभाषित करता है।
- Gregor Hohpe, “Dynamic Router”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DynamicRouter.html>
- Gregor Hohpe, “Control Bus”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Apache Camel दस्तावेज़ीकरण, “Dynamic Router” घटक। <https://camel.apache.org/components/latest/dynamic-router-component.html>
- Apache Camel दस्तावेज़ीकरण, “Dynamic Router” EIP (मूल)। <https://camel.apache.org/components/latest/eips/dynamicRouter-eip.html>
- Spring Integration संदर्भ, “Routers”, dynamic routers पर खंड सहित। <https://docs.spring.io/spring-integration/reference/router.html>
- Chris Richardson, “Pattern: Service registry”, microservices.io। <https://microservices.io/patterns/service-registry.html>
- Envoy दस्तावेज़ीकरण, “xDS REST and gRPC protocol”। <https://www.envoyproxy.io/docs/envoy/latest/api-docs/xds_protocol>
