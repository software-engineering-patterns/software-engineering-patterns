---
title: कंट्रोल बस
slug: कंट्रोल-बस
category: enterprise-integration
kind: pattern
summary: application के संदेश प्रवाह के साथ चलने वाले समर्पित नियंत्रण चैनलों पर commands भेजकर और स्थिति एकत्र करके एक वितरित messaging सिस्टम का प्रबंधन करें।
aliases:
  - कंट्रोल बस
  - नियंत्रण बस
  - Control Bus
  - Management bus
  - Control channel
tags:
  - messaging
  - system-management
  - operations
  - integration
related:
  - मैसेज-बस
  - डिटूर
  - वायर-टैप
  - टेस्ट-मैसेज
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - एप्लिकेशन-मेट्रिक्स
  - फ़ीचर-टॉगल
  - चैनल-पर्जर
---
# कंट्रोल बस

## सारांश

एक Control Bus स्वयं integration सिस्टम के प्रबंधन के लिए आरक्षित messaging चैनलों का एक समूह है। हर घटक उस पर “pause”, “resume”, या “यह सेटिंग बदलो” जैसे commands के लिए सुनता है, और उस पर heartbeats, आँकड़े, और त्रुटियाँ प्रकाशित करता है। संचालक और उपकरण एक चैनल परिवार के ज़रिए दर्जनों वितरित घटकों का प्रबंधन करते हैं, उसी messaging इन्फ्रास्ट्रक्चर का उपयोग करते हुए जिस पर बिज़नेस डेटा पहले से यात्रा करता है, लेकिन उससे अलग रखा।

## अन्य नाम

प्रबंधन बस (management bus) या नियंत्रण चैनल (control channel)। कई टीमें वही चीज़ “control plane” लेबल के तहत बनाती हैं, नेटवर्किंग के एक [control plane](https://en.wikipedia.org/wiki/Control_plane) के विचार को उधार लेते हुए जो data plane से अलग है।

## उद्देश्य

एक वितरित messaging समाधान के घटकों को दूर से और एकसमान रूप से प्रशासित, निगरानी, और फिर से कॉन्फ़िगर करें, प्रबंधन ट्रैफ़िक को application के डेटा चैनलों में मिलाए बिना।

## समस्या

आपका ऑर्डर पूर्ति प्रवाह तीन डेटा केंद्रों में बारह घटकों तक फैला है: routers, translators, enrichers, और एक गोदाम सिस्टम और एक carrier API के adapters। Black Friday पर carrier API त्रुटियाँ लौटाने लगता है। आपको carrier adapter को रोकना है ताकि संदेश विफल होने के बजाय queue में जमा हों, जाँचना है कि पिछले मिनट में हर router ने कितने संदेश संसाधित किए, और एक translator में विस्तृत logging चालू करनी है। कुछ घटक virtual machines पर चलते हैं, कुछ containers में, एक विक्रेता उत्पाद है।

एक साझा प्रबंधन चैनल के बिना, उनमें से हर कार्य का मतलब एक अलग उपकरण है: एक host में SSH करें, एक नए environment variable के साथ फिर से deploy करें, एक विक्रेता console खोलें, कई मशीनों पर logs grep करें। कुछ घटक संचालन नेटवर्क से बिल्कुल नहीं पहुँचे जा सकते, क्योंकि डेटा केंद्रों के बीच केवल broker port खुला है। आप देख सकते हैं कि कुछ ग़लत है, लेकिन आप पूरे सिस्टम पर कार्य नहीं कर सकते।

घटक पहले से एक चीज़ साझा करते हैं: messaging सिस्टम। उनमें से हर एक पहले से शामिल सभी नेटवर्क पर संदेश भेज और प्राप्त कर सकता है।

## संदर्भ और प्रभावी कारक

- **घटक फैले हुए हैं।** वे अलग hosts, नेटवर्क, और प्लेटफ़ॉर्म पर चलते हैं, अक्सर ऐसे firewalls के पीछे जो केवल broker ट्रैफ़िक की अनुमति देते हैं।
- **संचालकों को एक एकसमान interface चाहिए।** रोकने, निरीक्षण करने, और फिर से कॉन्फ़िगर करने का एक तरीक़ा सीखना बारह सीखने से कहीं बेहतर है।
- **प्रबंधन ट्रैफ़िक को बिज़नेस ट्रैफ़िक में हस्तक्षेप नहीं करना चाहिए।** ऑर्डर का एक backlog एक “pause” command में देरी नहीं करना चाहिए, और heartbeats की बाढ़ ऑर्डर को धीमा नहीं करनी चाहिए।
- **नियंत्रण शक्तिशाली और ख़तरनाक है।** जो कोई “purge” या “reroute” भेज सकता है वह वास्तविक नुक़सान कर सकता है, इसलिए पहुँच को कसकर नियंत्रित करना होगा।
- **स्थिति लगातार बहनी चाहिए।** स्वास्थ्य, throughput, और त्रुटि गिनतियाँ केवल तभी उपयोगी हैं जब वे आती रहें।
- **घटकों को सरल रहना चाहिए।** हर एक को अपने प्रबंधन वेब सर्वर, प्रमाणीकरण stack, और कॉन्फ़िगरेशन API की ज़रूरत नहीं होनी चाहिए।

## समाधान

समर्पित नियंत्रण चैनल बनाएँ जो application के समान messaging इन्फ्रास्ट्रक्चर का उपयोग करें, और हर घटक को उसके डेटा चैनलों के अलावा उनसे जोड़ें। इसलिए हर घटक दो messaging उपप्रणालियों पर बैठता है: application संदेश प्रवाह और Control Bus।

bus पर विशिष्ट ट्रैफ़िक कुछ समूहों में आता है:

- **कॉन्फ़िगरेशन**: commands जो runtime पर पैरामीटर बदलते हैं, जैसे एक routing तालिका, एक batch आकार, या एक log स्तर। एक [डिटूर](../डिटूर/) इसी तरह चालू और बंद किया जाता है।
- **जीवनचक्र**: start, stop, pause, resume, drain।
- **Heartbeat**: आवधिक “मैं जीवित हूँ” संदेश ताकि एक मॉनिटर मौन विफलताओं का पता लगा सके।
- **टेस्ट संदेश**: डेटा प्रवाह में डाले गए और सत्यापित कृत्रिम संदेश, जैसा [टेस्ट मैसेज](../टेस्ट-मैसेज/) में वर्णित है।
- **Exceptions**: उन त्रुटियों की रिपोर्ट जिन्हें एक घटक ने संभाला या नहीं संभाल सका।
- **आँकड़े**: गिनतियाँ, latencies, queue गहराइयाँ, आवधिक रूप से या अनुरोध पर प्रकाशित।
- **Live console**: एक संचालक उपकरण जो commands भेजता है और पूरे सिस्टम की स्थिति दिखाता है।

प्रतिभागी हैं:

- **प्रबंधित घटक**: कोई भी endpoint, router, translator, या adapter जो एक छोटा प्रबंधन interface उजागर करता है।
- **नियंत्रण एजेंट**: घटक के अंदर या बगल में कोड जो command चैनल सुनता है, commands को प्रमाणित और निष्पादित करता है, और स्थिति प्रकाशित करता है।
- **Command चैनल**: घटकों तक निर्देश ढोता है, अक्सर प्रति घटक एक चैनल या addressing के साथ एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/)।
- **स्थिति चैनल**: घटकों से मॉनिटरों तक heartbeats, आँकड़े, और exceptions ढोता है।
- **प्रबंधन console**: वह उपकरण या स्वचालन जो commands जारी करता है और स्थिति एकत्र करता है।

## संरचना

```mermaid
flowchart TB
    subgraph Data["Application message flow"]
        IN[(orders.in)] --> R[Order router] --> T[Translator] --> A[Carrier adapter] --> OUT[(carrier.out)]
    end
    subgraph Control["Control Bus"]
        CMD[(control.commands)]
        STAT[(control.status)]
    end
    CON[Management console] --> CMD
    CMD -.-> R
    CMD -.-> T
    CMD -.-> A
    R -.-> STAT
    T -.-> STAT
    A -.-> STAT
    STAT --> CON
```

ठोस पथ बिज़नेस प्रवाह है। बिंदुदार रेखाएँ Control Bus हैं। console `control.commands` पर commands प्रकाशित करता है; हर घटक का नियंत्रण एजेंट उसे संबोधित commands उठाता है, उन्हें निष्पादित करता है, और `control.status` पर एक परिणाम प्रकाशित करता है। घटक एक timer पर वहाँ heartbeats और आँकड़े भी प्रकाशित करते हैं। क्योंकि नियंत्रण चैनल अलग हैं, 50,000 ऑर्डर की एक queue एक pause command में देरी नहीं करती।

## उदाहरण

यह TypeScript नियंत्रण एजेंट किसी भी ऐसे घटक से जुड़ता है जो एक छोटा `Manageable` interface लागू करता है। यह संचालकों की एक अनुमति-सूची से हस्ताक्षरित commands स्वीकार करता है, उन्हें निष्पादित करता है, और परिणाम और heartbeats रिपोर्ट करता है।

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface Bus {
  subscribe(channel: string, handler: (body: string) => Promise<void>): void;
  publish(channel: string, body: string): Promise<void>;
}

interface Manageable {
  readonly name: string;
  pause(): Promise<void>;
  resume(): Promise<void>;
  configure(settings: Record<string, string | number | boolean>): Promise<void>;
  stats(): { processed: number; failed: number; paused: boolean; backlog: number };
}

type ControlCommand =
  | { kind: "pause" }
  | { kind: "resume" }
  | { kind: "configure"; settings: Record<string, string | number | boolean> }
  | { kind: "report-stats" };

interface Envelope {
  commandId: string;
  target: string;      // component name, or "*" for all
  issuedBy: string;
  issuedAt: string;
  command: ControlCommand;
  signature: string;   // HMAC over the other fields
}

export class ControlAgent {
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly bus: Bus,
    private readonly component: Manageable,
    private readonly secret: Buffer,
    private readonly allowedOperators: ReadonlySet<string>,
    private readonly maxAgeMs = 60_000,
  ) {}

  start(): void {
    this.bus.subscribe("control.commands", (body) => this.onCommand(body));
    this.timer = setInterval(() => void this.emit("heartbeat", this.component.stats()), 15_000);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  private async onCommand(body: string): Promise<void> {
    const envelope = JSON.parse(body) as Envelope;
    if (envelope.target !== this.component.name && envelope.target !== "*") return;

    const rejection = this.validate(envelope);
    if (rejection) {
      await this.emit("command-rejected", { commandId: envelope.commandId, reason: rejection });
      return;
    }

    try {
      const { command } = envelope;
      switch (command.kind) {
        case "pause": await this.component.pause(); break;
        case "resume": await this.component.resume(); break;
        case "configure": await this.component.configure(command.settings); break;
        case "report-stats": break;
      }
      await this.emit("command-completed", { commandId: envelope.commandId, stats: this.component.stats() });
    } catch (error) {
      await this.emit("command-failed", { commandId: envelope.commandId, error: String(error) });
    }
  }

  private validate(e: Envelope): string | undefined {
    if (!this.allowedOperators.has(e.issuedBy)) return "operator not allowed";
    if (Date.now() - Date.parse(e.issuedAt) > this.maxAgeMs) return "command expired";
    const { signature, ...unsigned } = e;
    const expected = createHmac("sha256", this.secret).update(JSON.stringify(unsigned)).digest();
    const given = Buffer.from(signature, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return "bad signature";
    return undefined;
  }

  private emit(kind: string, data: Record<string, unknown> | object): Promise<void> {
    return this.bus.publish(
      "control.status",
      JSON.stringify({ component: this.component.name, kind, at: new Date().toISOString(), data }),
    );
  }
}
```

इसे carrier adapter के साथ उपयोग करना, और एक संचालन script से उस adapter को रोकना:

```typescript
declare const bus: Bus;
declare const carrierAdapter: Manageable; // name: "carrier-adapter"
declare const controlSecret: Buffer;

new ControlAgent(bus, carrierAdapter, controlSecret, new Set(["oncall@ops", "release-bot"])).start();

async function sendCommand(target: string, command: ControlCommand, operator: string): Promise<string> {
  const unsigned = {
    commandId: crypto.randomUUID(),
    target,
    issuedBy: operator,
    issuedAt: new Date().toISOString(),
    command,
  };
  const signature = createHmac("sha256", controlSecret).update(JSON.stringify(unsigned)).digest("hex");
  await bus.publish("control.commands", JSON.stringify({ ...unsigned, signature }));
  return unsigned.commandId; // watch control.status for this ID
}

await sendCommand("carrier-adapter", { kind: "pause" }, "oncall@ops");
```

जब adapter रुकता है, तो वह अपनी input queue से खींचना बंद करता है, इसलिए ऑर्डर broker में सुरक्षित रूप से जमा होते हैं। जब carrier ठीक होता है, तो एक `resume` command backlog ख़ाली करता है। command ID console को हर `command-completed` रिपोर्ट को उसे कारण बने अनुरोध से मिलाने देता है। ध्यान दें कि हस्ताक्षर envelope के फ़ील्ड पर एक निश्चित क्रम में गणना किया जाता है, जो काम करता है क्योंकि दोनों पक्ष object को एक ही तरह बनाते हैं; एक production संस्करण एक canonical serialization या एक मानक token फ़ॉर्मेट उपयोग करेगा।

## कब उपयोग करें

- आपका integration समाधान अलग hosts या नेटवर्क पर कई घटकों तक फैला है, और broker वह एक चीज़ है जिस तक वे सभी पहुँच सकते हैं।
- संचालकों को फिर से deploy किए बिना runtime पर घटकों को रोकना, फिर शुरू करना, फिर से कॉन्फ़िगर करना, या निरीक्षण करना है।
- आप [डिटूर](../डिटूर/) या [वायर टैप](../वायर-टैप/) जैसे निदान पैटर्न को दूर से चालू और बंद करना चाहते हैं।
- आपको उन घटकों से heartbeats और आँकड़े चाहिए जो HTTP endpoints उजागर नहीं करते।
- आप [टेस्ट मैसेज](../टेस्ट-मैसेज/) के साथ सक्रिय निगरानी चलाते हैं और परिणाम रिपोर्ट करने के लिए एक चैनल चाहिए।

## कब उपयोग न करें

- आपके सभी घटक पहले से एक प्रबंधन API वाले प्लेटफ़ॉर्म पर चलते हैं, जैसे Kubernetes या एक प्रबंधित integration सर्विस। एक समानांतर बनाने के बजाय उस प्लेटफ़ॉर्म का control plane उपयोग करें।
- आपको केवल स्वास्थ्य जाँच और metrics चाहिए। pull-आधारित [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) और मानक [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/) सरल हैं और tooling द्वारा बेहतर समर्थित हैं।
- कॉन्फ़िगरेशन बदलाव दुर्लभ हैं और एक deployment की प्रतीक्षा कर सकते हैं। एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) सर्विस या फिर से deploy ऑडिट करने में आसान है।
- आप नियंत्रण चैनलों को ठीक से सुरक्षित नहीं कर सकते। एक अप्रमाणित control bus broker पहुँच वाले किसी के लिए भी एक दूरस्थ “सब कुछ बंद करो” बटन है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विषम, वितरित घटकों के प्रबंधन का एक एकसमान तरीक़ा | हर घटक को एक नियंत्रण एजेंट चाहिए, जो बनाने और टेस्ट करने के लिए अतिरिक्त कोड है |
| जहाँ भी broker पहुँचता है वहाँ काम करता है, firewalls के पार भी | bus एक उच्च-मूल्य लक्ष्य है; इसे मज़बूत प्रमाणीकरण और ऑडिट चाहिए |
| प्रबंधन ट्रैफ़िक को बिज़नेस चैनलों से बाहर रखता है | अगर broker स्वयं बंद है, तो आप डेटा और नियंत्रण दोनों खो देते हैं |
| Asynchronous: commands और स्थिति थोड़े डिस्कनेक्शन से बचते हैं | asynchronous commands पुष्टि को जटिल बनाते हैं; आपको परिणामों को correlate करना होगा |
| heartbeats, आँकड़ों, और टेस्ट परिणामों का स्वाभाविक घर | आधुनिक प्लेटफ़ॉर्म control planes और observability stacks से अतिव्याप्त है |

केंद्रीय तनाव पहुँच और स्वतंत्रता के बीच है। मौजूदा messaging इन्फ्रास्ट्रक्चर पर सवार होना Control Bus को मुफ़्त में हर घटक तक पहुँच देता है, लेकिन इसका यह भी मतलब है कि प्रबंधन सिस्टम उस चीज़ के साथ भाग्य साझा करता है जिसका वह प्रबंधन करता है। जब broker अतिभारित है, तो नियंत्रण चैनल ठीक तब धीमे हो सकते हैं जब आपको उनकी ज़रूरत हो। इसे अलग queues या एक अलग virtual host, जहाँ broker सपोर्ट करे वहाँ नियंत्रण संदेशों के लिए प्राथमिकता, और उस मामले के लिए एक fallback पथ (एक प्लेटफ़ॉर्म API या सीधी पहुँच) से कम करें जहाँ broker स्वयं समस्या है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अलग करें, केवल लेबल न लगाएँ।** नियंत्रण ट्रैफ़िक के लिए अलग चैनल या एक अलग virtual host उपयोग करें, ताकि डेटा चैनलों पर backlogs और quotas उसे प्रभावित न करें।
- **commands को idempotent और समाप्त होने वाला बनाएँ।** एक “resume” के बाद आने वाला एक विलंबित “pause” बिना command से बुरा हो सकता है। एक जारी समय शामिल करें, बासी commands अस्वीकार करें, और हर command को एक ID दें ताकि पुनःप्रयास हानिरहित हों।
- **प्रमाणित करें, अधिकृत करें, ऑडिट करें।** commands पर हस्ताक्षर करें या प्रमाणित करें, सीमित करें कि कौन किस प्रकार के जारी कर सकता है, और हर command और उसका परिणाम एक टिकाऊ भंडार में log करें।
- **स्थिति के लिए pull और push दोनों को प्राथमिकता दें।** आवधिक heartbeats मौन मृत्यु का पता लगाते हैं; मांग पर `report-stats` commands संचालक के पूछने पर ताज़ा संख्याएँ देते हैं।
- **अनुपस्थित heartbeats पर नज़र रखें।** मॉनिटर को रिपोर्ट करना बंद करने वाले घटक पर alert करना होगा, केवल विफलता की रिपोर्ट पर नहीं।
- **आधुनिक उपकरणों से जोड़ें।** शुरू से dashboards बनाने के बजाय स्थिति चैनल से आँकड़े अपने metrics सिस्टम में प्रकाशित करें।

## ज्ञात उपयोग

- स्प्रिंग इंटीग्रेशन एक Control Bus endpoint देता है जो beans पर प्रबंधन ऑपरेशन आह्वान करने के लिए command संदेश स्वीकार करता है, जैसे endpoints शुरू और बंद करना, और [Java Management Extensions](https://en.wikipedia.org/wiki/Java_Management_Extensions) (JMX) के साथ एकीकृत होता है।
- अपाचे कैमल का Control Bus घटक संदेशों को routes शुरू, बंद, निलंबित, और फिर शुरू करने और route स्थिति और आँकड़े पूछने देता है।
- Hohpe और Woolf की पुस्तक अपने Loan Broker उदाहरण को एक प्रबंधन console से instrument करके पैटर्न को दर्शाती है।

## संबंधित पैटर्न

- [मैसेज बस](../मैसेज-बस/): application डेटा के लिए साझा इन्फ्रास्ट्रक्चर; Control Bus प्रबंधन के लिए एक समानांतर bus है।
- [डिटूर](../डिटूर/): एक router जिसका पथ Control Bus के ज़रिए बदला जाता है।
- [वायर टैप](../वायर-टैप/): अक्सर नियंत्रण commands के ज़रिए सक्षम या अक्षम किया जाता है।
- [टेस्ट मैसेज](../टेस्ट-मैसेज/): कृत्रिम ट्रैफ़िक जिसके परिणाम Control Bus पर रिपोर्ट किए जाते हैं।
- [चैनल पर्जर](../चैनल-पर्जर/): एक प्रबंधन ऑपरेशन जो आमतौर पर bus के ज़रिए ट्रिगर होता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): स्वास्थ्य देखने का pull-आधारित, HTTP-उन्मुख तरीक़ा।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): जहाँ bus से स्थिति आमतौर पर पहुँचती है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): integration घटकों के बजाय application व्यवहार के लिए runtime कॉन्फ़िगरेशन।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 11, “System Management”, Control Bus का परिचय देता है। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Control Bus”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe और Bobby Woolf, “Introduction to System Management”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Control Bus”। <https://docs.spring.io/spring-integration/reference/control-bus.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “JMX Support”। <https://docs.spring.io/spring-integration/reference/jmx.html>
- Apache Camel दस्तावेज़ीकरण, “Control Bus” घटक। <https://camel.apache.org/components/latest/controlbus-component.html>
- Wikipedia, “Control plane”। <https://en.wikipedia.org/wiki/Control_plane>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। production सिस्टम के लिए control planes और परिचालन नियंत्रण कवर करती है। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
