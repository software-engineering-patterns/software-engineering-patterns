---
title: कंपोनेंट कॉन्फ़िगरेटर
slug: कंपोनेंट-कॉन्फ़िगरेटर
category: object-oriented-design
kind: pattern
summary: किसी एप्लिकेशन को कॉन्फ़िगरेशन से संचालित होकर रन टाइम पर कंपोनेंट कार्यान्वयनों को जोड़ने, इनिशियलाइज़ करने, निलंबित करने, फिर से शुरू करने और अलग करने दें, एप्लिकेशन को रोके या फिर से बनाए बिना।
aliases:
  - सर्विस कॉन्फ़िगरेटर
  - Service Configurator
tags:
  - posa
  - dynamic-loading
  - runtime-reconfiguration
  - lifecycle
related:
  - प्लगइन
  - माइक्रोकर्नेल-आर्किटेक्चर
  - एक्सटेंशन-इंटरफ़ेस
  - फ़ीचर-टॉगल
  - रजिस्ट्री
  - डिपेंडेंसी-इंजेक्शन
  - स्ट्रैटेजी
---
# कंपोनेंट कॉन्फ़िगरेटर

## सारांश

कंपोनेंट कॉन्फ़िगरेटर किसी एप्लिकेशन के हर बदलने योग्य हिस्से को एक समान जीवनचक्र इंटरफ़ेस (इनिशियलाइज़, फ़ाइनलाइज़, निलंबित, फिर से शुरू, रिपोर्ट) देता है और एक कॉन्फ़िगरेटर को एक कॉन्फ़िगरेशन स्क्रिप्ट के अनुसार रन टाइम पर उन हिस्सों को लोड करने, शुरू करने, रोकने और अनलोड करने का प्रभारी बनाता है। ऑपरेटर एक नया प्रोटोकॉल हैंडलर जोड़ सकते हैं, एक मूल्य निर्धारण इंजन बदल सकते हैं, या एक दुर्व्यवहार करने वाले इंटीग्रेशन को रोक सकते हैं जबकि प्रोसेस ट्रैफ़िक की सेवा करती रहती है। यह चल रहे कंपोनेंट के जीवनचक्र के बारे में है, जो इसे उन पैटर्न से अलग करता है जो स्टार्टअप पर केवल एक बार एक कार्यान्वयन चुनते हैं।

## अन्य नाम

सर्विस कॉन्फ़िगरेटर (Service Configurator), Douglas Schmidt के पहले के पेपर में और ACE टूलकिट के `ACE_Service_Config` फ़्रेमवर्क में उपयोग किया गया नाम।

## उद्देश्य

किसी एप्लिकेशन को रन टाइम पर अपने कंपोनेंट कार्यान्वयनों को जोड़ने और अलग करने देना, बिना एप्लिकेशन को संशोधित, फिर से कंपाइल या स्टैटिक रूप से फिर से लिंक किए, और कंपोनेंट को चल रही प्रोसेस को बंद और फिर से शुरू किए बिना अलग प्रोसेस में फिर से कॉन्फ़िगर होने देना। यह *Pattern-Oriented Software Architecture, Volume 2* (POSA2) में बताए गए उद्देश्य का भावानुवाद है।

## समस्या

एक नोटिफ़िकेशन गेटवे की कल्पना करें जो एक रिटेल प्लेटफ़ॉर्म के लिए ऑर्डर पुष्टि, शिपिंग अपडेट और पासवर्ड रीसेट भेजता है। यह एक ईमेल प्रोवाइडर, एक SMS (Short Message Service) एग्रीगेटर और एक मोबाइल पुश सर्विस से बात करता है। गेटवे एक लंबे समय तक चलने वाली प्रोसेस के रूप में चलता है जो हज़ारों खुले कनेक्शन और रीट्राई की प्रतीक्षा कर रहे संदेशों की एक इन-मेमोरी कतार रखती है।

SMS एग्रीगेटर एक नया API संस्करण घोषित करता है, और व्यवसाय एक नए बाज़ार के लिए एक दूसरा एग्रीगेटर जोड़ना चाहता है। वर्तमान डिज़ाइन में, चैनल `main.ts` में इम्पोर्ट और बनाए जाते हैं। हर बदलाव का मतलब है एक कोड संपादन, एक बिल्ड, एक डिप्लॉयमेंट और एक रीस्टार्ट। रीस्टार्ट इन-मेमोरी रीट्राई कतार गिरा देता है जब तक कोई उसे पहले ख़ाली करना याद न रखे, और पीक सीज़न के दौरान ऑपरेशंस टीम का वैसे भी एक बदलाव फ़्रीज़ होता है, इसलिए नया बाज़ार दो हफ़्ते देर से शुरू होता है।

फिर, एक शाम, पुश सर्विस एरर लौटाने लगती है और उसकी क्लाइंट लाइब्रेरी रीट्राई करते समय मेमोरी लीक करती है। ऑपरेशंस केवल पुश चैनल को रोकना चाहता है, ईमेल और SMS को जारी रहने देते हुए, और वेंडर के ठीक होने पर उसे फिर से शुरू करना चाहता है। चैनल को कमेंट आउट करके एक डिप्लॉयमेंट के अलावा ऐसा करने का कोई तरीका नहीं।

अंतर्निहित समस्या यह है कि निर्णय “इस प्रोसेस में कौन-से कंपोनेंट चलते हैं, और किस स्टेट में” बिल्ड समय पर तय होता है, जबकि जिन लोगों को इसे बदलना है वे रन टाइम पर काम करते हैं।

## संदर्भ और प्रभावी कारक

- **लंबे समय तक चलने वाली प्रोसेस को फिर से शुरू करना महँगा है।** वे कनेक्शन, कैश और चल रहा काम रखती हैं; रीस्टार्ट की क़ीमत उपलब्धता और कभी-कभी डेटा है।
- **कौन-से कंपोनेंट चलते हैं, और किन सेटिंग के साथ, यह डिप्लॉयमेंट के बाद बदलता है।** नए बाज़ार, वेंडर बदलाव, घटनाएँ और प्रयोग सभी इसकी माँग करते हैं।
- **कंपोनेंट स्वतंत्र रूप से विकसित और भेजे जाने चाहिए।** एक नए चैनल के लिए गेटवे को फिर से बनाना ज़रूरी नहीं होना चाहिए।
- **ऑपरेटर को कोड के बिना नियंत्रण चाहिए।** एक कॉन्फ़िगरेशन फ़ाइल, एक प्रशासनिक कमांड, या एक सिग्नल काफ़ी होना चाहिए।
- **कंपोनेंट रिसोर्स रखते हैं।** एक को लोड करने पर उसे ठीक से इनिशियलाइज़ करना चाहिए; एक को अनलोड करने पर उसके कनेक्शन, टाइमर और मेमोरी छोड़नी चाहिए।
- **समान प्रबंधन को एक समान इंटरफ़ेस चाहिए।** कॉन्फ़िगरेटर हर कंपोनेंट की विचित्रताएँ नहीं जान सकता।
- **गतिशीलता के जोखिम हैं।** रन-टाइम बदलाव एक प्रोसेस को ऐसी स्टेट में छोड़ सकते हैं जिसे किसी ने टेस्ट नहीं किया, और डायनामिक लोडिंग ऐसा कोड ला सकती है जिसकी कभी साथ में समीक्षा नहीं हुई।

## समाधान

जीवनचक्र मेथड वाला एक कंपोनेंट इंटरफ़ेस परिभाषित करें जिन्हें कॉन्फ़िगरेटर किसी भी कंपोनेंट पर कॉल कर सके। हर कंक्रीट कंपोनेंट को इस तरह पैकेज करें कि वह गतिशील रूप से लोड हो सके (एक शेयर्ड लाइब्रेरी, एक JavaScript मॉड्यूल, एक बंडल)। लोड किए गए कंपोनेंट को एक रिपॉज़िटरी में रखें। एक कंपोनेंट कॉन्फ़िगरेटर कॉन्फ़िगरेशन निर्देश पढ़ता है, उनकी तुलना जो चल रहा है उससे करता है, और मेल खाने के लिए कंपोनेंट को लोड, इनिशियलाइज़, निलंबित, फिर से शुरू, फ़ाइनलाइज़ और अनलोड करता है।

प्रतिभागी हैं:

- **कंपोनेंट**: समान इंटरफ़ेस, आमतौर पर `init(args)`, `fini()`, `suspend()`, `resume()` और `info()`।
- **कंक्रीट कंपोनेंट**: कार्यान्वयन, हर एक डायनामिक लोडिंग के लिए पैकेज किया गया और इस बात से अनजान कि उसे कैसे लोड किया गया।
- **कंपोनेंट रिपॉज़िटरी**: लोड किए गए कंपोनेंट और उनकी स्टेट ट्रैक करती है ताकि उन्हें खोजा, प्रबंधित और रिपोर्ट किया जा सके।
- **कंपोनेंट कॉन्फ़िगरेटर**: कॉन्फ़िगरेशन निर्देशों (इस मॉड्यूल को इन आर्गुमेंट के साथ लोड करो, उसे हटाओ, दूसरे को निलंबित करो) की व्याख्या करता है और रिपॉज़िटरी के ज़रिए जीवनचक्र चलाता है।
- **कॉन्फ़िगरेशन स्रोत**: निर्देशों की एक स्क्रिप्ट या फ़ाइल, और उसे फिर से पढ़ने के लिए एक ट्रिगर (एक सिग्नल, एक फ़ाइल वॉचर, एक एडमिन एंडपॉइंट)।

नीचे का तंत्र [डायनामिक लोडिंग](https://en.wikipedia.org/wiki/Dynamic_loading) है: एक चल रही प्रोसेस में नया कोड लाने और, आदर्श रूप से, उसे फिर से हटाने की क्षमता। पैटर्न वह जीवनचक्र अनुशासन जोड़ता है जो डायनामिक लोडिंग को उपयोग करने लायक सुरक्षित बनाता है।

## संरचना

```mermaid
classDiagram
    class Component {
        <<interface>>
        +init(args) Promise
        +fini() Promise
        +suspend() Promise
        +resume() Promise
        +info() string
    }
    class EmailChannel
    class SmsChannel
    class PushChannel
    class ComponentRepository {
        +insert(name, component)
        +remove(name)
        +find(name) Component
        +all()
    }
    class ComponentConfigurator {
        +apply(directives) Promise
        +reload() Promise
    }
    Component <|.. EmailChannel
    Component <|.. SmsChannel
    Component <|.. PushChannel
    ComponentConfigurator --> ComponentRepository : manages
    ComponentRepository o--> Component : holds
    ComponentConfigurator ..> Component : loads dynamically and drives lifecycle
```

स्टार्टअप पर और हर रीलोड सिग्नल पर, कॉन्फ़िगरेटर निर्देश पढ़ता है, रिपॉज़िटरी की वर्तमान सामग्री से अंतर की गणना करता है, और उसे लागू करता है: यह नए मॉड्यूल इम्पोर्ट करता है और `init` कॉल करता है, हटाए गए पर `fini` कॉल करता है, और जहाँ केवल स्टेट बदली वहाँ `suspend` या `resume` कॉल करता है। एप्लिकेशन का बाकी हिस्सा रिपॉज़िटरी में कंपोनेंट खोजता है और उन्हें कभी सीधे इम्पोर्ट नहीं करता।

## उदाहरण

नोटिफ़िकेशन गेटवे पाँच जीवनचक्र मेथड वाला एक चैनल कंपोनेंट परिभाषित करता है। कॉन्फ़िगरेशन फ़ाइल सूचीबद्ध करती है कि कौन-से चैनल चलाने हैं, किस मॉड्यूल से, किन आर्गुमेंट के साथ, और हर एक सक्रिय है या नहीं।

```typescript
// component.ts
export interface Component {
  init(args: Record<string, string>): Promise<void>;
  fini(): Promise<void>;
  suspend(): Promise<void>;
  resume(): Promise<void>;
  info(): string;
}

export interface NotificationChannel extends Component {
  send(to: string, subject: string, body: string): Promise<void>;
}

export type ComponentState = "active" | "suspended";

export interface Directive {
  name: string;
  module: string;                  // path or package specifier to import
  args: Record<string, string>;
  state: ComponentState;
}
```

एक कंक्रीट कंपोनेंट एक साधारण मॉड्यूल है जिसका डिफ़ॉल्ट एक्सपोर्ट एक फ़ैक्टरी है। यह अपने रिसोर्स का मालिक है और उन्हें `fini` में छोड़ता है:

```typescript
// channels/sms-aggregator.ts
import type { NotificationChannel } from "../component.js";

export default function create(): NotificationChannel {
  let endpoint = "";
  let apiKey = "";
  let paused = false;
  let controller = new AbortController();

  return {
    async init(args) {
      endpoint = args.endpoint ?? "";
      apiKey = args.apiKey ?? "";
      if (!endpoint || !apiKey) throw new Error("sms-aggregator requires endpoint and apiKey");
    },
    async fini() {
      controller.abort(); // cancel in-flight requests
    },
    async suspend() {
      paused = true;
    },
    async resume() {
      paused = false;
      controller = new AbortController();
    },
    info() {
      return `SMS via ${new URL(endpoint).host}${paused ? " (suspended)" : ""}`;
    },
    async send(to, _subject, body) {
      if (paused) throw new Error("sms channel is suspended");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ to, text: body }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`sms send failed: ${response.status}`);
    },
  };
}
```

रिपॉज़िटरी और कॉन्फ़िगरेटर इंटरफ़ेस के ज़रिए किसी भी कंपोनेंट का प्रबंधन करते हैं। कॉन्फ़िगरेटर वांछित कॉन्फ़िगरेशन और जो चल रहा है उसके बीच अंतर की गणना करता है, इसलिए एक अपरिवर्तित फ़ाइल को फिर से लोड करना एक नो-ऑप है:

```typescript
// configurator.ts
import { readFile } from "node:fs/promises";
import type { Component, ComponentState, Directive } from "./component.js";

interface Entry { component: Component; directive: Directive; state: ComponentState }

export class ComponentRepository<C extends Component = Component> {
  private readonly entries = new Map<string, Entry>();

  find(name: string): C | undefined {
    const entry = this.entries.get(name);
    return entry?.state === "active" ? (entry.component as C) : undefined;
  }
  get(name: string): Entry | undefined { return this.entries.get(name); }
  set(name: string, entry: Entry): void { this.entries.set(name, entry); }
  delete(name: string): void { this.entries.delete(name); }
  names(): string[] { return [...this.entries.keys()]; }
  report(): string[] { return [...this.entries.values()].map((e) => e.component.info()); }
}

export class ComponentConfigurator {
  constructor(private readonly repository: ComponentRepository, private readonly configPath: string) {}

  async reload(): Promise<void> {
    const directives = JSON.parse(await readFile(this.configPath, "utf8")) as Directive[];
    await this.apply(directives);
  }

  async apply(directives: readonly Directive[]): Promise<void> {
    const wanted = new Map(directives.map((d) => [d.name, d]));

    for (const name of this.repository.names()) {
      const current = this.repository.get(name)!;
      const next = wanted.get(name);
      const changed = !next || next.module !== current.directive.module ||
        JSON.stringify(next.args) !== JSON.stringify(current.directive.args);
      if (changed) {
        await current.component.fini();
        this.repository.delete(name);
      }
    }

    for (const directive of directives) {
      const existing = this.repository.get(directive.name);
      if (!existing) {
        const loaded = (await import(directive.module)) as { default: () => Component };
        const component = loaded.default();
        await component.init(directive.args);
        if (directive.state === "suspended") await component.suspend();
        this.repository.set(directive.name, { component, directive, state: directive.state });
      } else if (existing.state !== directive.state) {
        await (directive.state === "suspended" ? existing.component.suspend() : existing.component.resume());
        this.repository.set(directive.name, { ...existing, directive, state: directive.state });
      }
    }
  }
}
```

इसे जोड़ना: गेटवे `SIGHUP` पर अपना कॉन्फ़िगरेशन फिर से लोड करता है, “अपना कॉन्फ़िगरेशन फिर से पढ़ो” के लिए पारंपरिक Unix सिग्नल, और हर संदेश के लिए नाम से चैनल खोजता है।

```typescript
// main.ts
import type { NotificationChannel } from "./component.js";
import { ComponentConfigurator, ComponentRepository } from "./configurator.js";

const channels = new ComponentRepository<NotificationChannel>();
const configurator = new ComponentConfigurator(channels, "/etc/notify/components.json");

await configurator.reload();
process.on("SIGHUP", () => {
  configurator.reload()
    .then(() => console.info("reconfigured:", channels.report()))
    .catch((error) => console.error("reconfiguration failed; keeping previous components", error));
});

export async function notify(channelName: string, to: string, subject: string, body: string): Promise<void> {
  const channel = channels.find(channelName);
  if (!channel) throw new Error(`channel ${channelName} is not active`);
  await channel.send(to, subject, body);
}
```

कॉन्फ़िगरेशन फ़ाइल सादा डेटा है। एक वेंडर घटना के दौरान पुश सूचनाएँ रोकने के लिए, एक ऑपरेटर `"state": "active"` को `"suspended"` में बदलता है और `SIGHUP` भेजता है; एक दूसरा SMS एग्रीगेटर जोड़ने के लिए, वे एक नए स्थापित मॉड्यूल की ओर इशारा करने वाली एक प्रविष्टि जोड़ते हैं।

```json
[
  { "name": "email", "module": "./channels/email-provider.js", "args": { "region": "us-east" }, "state": "active" },
  { "name": "sms", "module": "./channels/sms-aggregator.js", "args": { "endpoint": "https://sms.example.com/v2/messages", "apiKey": "from-secret-store" }, "state": "active" },
  { "name": "push", "module": "./channels/push-service.js", "args": {}, "state": "suspended" }
]
```

एक ईमानदार चेतावनी: JavaScript रनटाइम इम्पोर्ट किए गए मॉड्यूल कैश करते हैं, इसलिए यहाँ “अलग करना” का मतलब कंपोनेंट को फ़ाइनलाइज़ करना और उसके रेफ़रेंस छोड़ना है। उसी मॉड्यूल फ़ाइल का बदला हुआ संस्करण लोड करने के लिए आमतौर पर एक नया स्पेसिफ़ायर (उदाहरण के लिए, एक संस्करण वाला पाथ) चाहिए। `dlclose` या OSGi के क्लास लोडर का उपयोग करने वाले नेटिव वातावरण वास्तव में कोड अनलोड कर सकते हैं; अधिकांश JavaScript होस्ट नहीं कर सकते।

## कब उपयोग करें

- एक लंबे समय तक चलने वाली प्रोसेस को रीस्टार्ट के बिना बदलना है कि वह कौन-से कंपोनेंट चलाती है, या उनकी सेटिंग।
- ऑपरेटर को घटनाओं के दौरान अलग-अलग इंटीग्रेशन को रोकना और फिर से शुरू करना है।
- कंपोनेंट होस्ट एप्लिकेशन से अलग विकसित, संस्करणित और भेजे जाते हैं।
- वही होस्ट बाइनरी अलग कॉन्फ़िगरेशन (अलग साइट, ग्राहक या हार्डवेयर) में डिप्लॉय होती है, और हर एक को केवल वही लोड करना चाहिए जो उसे चाहिए।
- आप एक सर्वर फ़्रेमवर्क या प्लेटफ़ॉर्म बना रहे हैं जिसे तीसरे पक्ष सेवाओं से विस्तारित करते हैं।

## कब उपयोग न करें

- कार्यान्वयन स्टार्टअप पर एक बार चुना जाता है और कभी नहीं बदलता। सरल [प्लगइन](../प्लगइन/) पैटर्न (या सादा [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/)) काफ़ी है।
- आपका डिप्लॉयमेंट प्लेटफ़ॉर्म पहले से रीस्टार्ट को सस्ता और सुरक्षित बनाता है (लोड बैलेंसर के पीछे रोलिंग डिप्लॉयमेंट, स्टेटलेस सर्विस)। फिर से डिप्लॉय करना अक्सर लाइव पुनःकॉन्फ़िगरेशन से सरल और बेहतर टेस्ट किया हुआ है।
- आपको केवल कोड रास्तों को चालू और बंद करना है। एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) कोड लोड या अनलोड किए बिना व्यवहार पलटता है।
- सुरक्षा नियम ऐसा कोड लोड करने से मना करते हैं जो समीक्षित, हस्ताक्षरित रिलीज़ का हिस्सा नहीं था।
- कंपोनेंट इतनी अधिक स्टेट साझा करते हैं कि एक को सुरक्षित रूप से फ़ाइनलाइज़ करने के लिए उन सबका समन्वय करना पड़ेगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रोसेस को रीस्टार्ट किए बिना चल रहे कंपोनेंट बदलें | रन-टाइम कॉन्फ़िगरेशन उन संयोजनों को कई गुना करते हैं जिन्हें आपको टेस्ट करना पड़ता है |
| समान जीवनचक्र प्रबंधन और रिपोर्टिंग को सामान्य बनाता है | हर कंपोनेंट को जीवनचक्र सही ढंग से लागू करना पड़ता है, रिसोर्स सफ़ाई सहित |
| कंपोनेंट स्वतंत्र रूप से विकसित और भेजे जा सकते हैं | डायनामिक लोडिंग कंपाइल-समय जाँच कमज़ोर करती है और डीबगिंग जटिल बनाती है |
| ऑपरेटर घटनाओं के दौरान सूक्ष्म नियंत्रण पाते हैं | कुछ प्लेटफ़ॉर्म पर कोड अनलोड करना अविश्वसनीय है (मॉड्यूल कैश, टिके हुए रेफ़रेंस) |
| डिप्लॉयमेंट फिर से बनाए बिना हर साइट के अनुसार ढाले जा सकते हैं | एक खराब कॉन्फ़िगरेशन एक स्वस्थ प्रोसेस तोड़ सकता है; आपको सत्यापन और रोलबैक चाहिए |

केंद्रीय तनाव रन-टाइम लचीलेपन और पूर्वानुमेयता के बीच है। हर पुनःकॉन्फ़िगरेशन एक ऐसी प्रोसेस स्टेट बनाता है जिसे किसी बिल्ड पाइपलाइन ने कभी नहीं देखा। पैटर्न तब फ़ायदेमंद है जब रीस्टार्ट वास्तव में महँगे हों और बदलाव वास्तव में बार-बार; अन्यथा, अपरिवर्तनीय डिप्लॉयमेंट के बारे में तर्क करना आसान है। अगर आप इसे अपनाते हैं, तो कॉन्फ़िगरेशन को लागू करने से पहले सत्यापित करें, जहाँ हो सके बदलावों को परमाणु रूप से लागू करें, और हर जीवनचक्र ट्रांज़िशन लॉग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **लागू करने से पहले सत्यापित करें।** पहले पूरे कॉन्फ़िगरेशन को पार्स और सत्यापित करें, और पुराने को फ़ाइनलाइज़ करने से पहले नए मॉड्यूल लोड करें, ताकि एक टाइपो आपको बिना किसी SMS चैनल के न छोड़ दे।
- **फ़ाइनलाइज़ करने से पहले शांत करें।** हटाए जा रहे कंपोनेंट में चल रहा काम हो सकता है। उसे निलंबित करें, चल रहे ऑपरेशन के ख़ाली होने की प्रतीक्षा करें, फिर `fini` कॉल करें।
- **पुनःकॉन्फ़िगरेशन को क्रमबद्ध करें।** दो ओवरलैप करने वाले रीलोड होड़ कर सकते हैं; उन्हें कतार में लगाएँ या दूसरे को अस्वीकार करें।
- **`info` को उपयोगी रखें।** हर कंपोनेंट के लिए एक-पंक्ति स्टेटस, एक एडमिन एंडपॉइंट के ज़रिए उजागर, ही वह तरीका है जिससे ऑपरेटर जानते हैं कि वास्तव में क्या चल रहा है।
- **मॉड्यूल पाथ का संस्करण रखें।** चूँकि JavaScript मॉड्यूल कैश करता है, नए संस्करण संस्करण वाले पाथ से लोड करें और पुराने को बिना रेफ़रेंस होने पर कचरा मानें।
- **तय करें कि कंपोनेंट एक-दूसरे पर निर्भर हो सकते हैं या नहीं।** अगर होते हैं, तो कॉन्फ़िगरेटर को इनिशियलाइज़ेशन और फ़ाइनलाइज़ेशन को क्रम देना पड़ता है; POSA2 इसे पैटर्न के एक कठिन हिस्से के रूप में चर्चा करता है।
- **केवल व्यवहार नहीं, जीवनचक्र टेस्ट करें।** हर कंपोनेंट के लिए, खराब आर्गुमेंट के साथ `init`, एक भेजने के दौरान `suspend`, और गार्बेज कलेक्शन के बाद `fini` टेस्ट करें।

## ज्ञात उपयोग

- ACE का Service Configurator फ़्रेमवर्क (`ACE_Service_Config`), जो `dynamic`, `remove`, `suspend` और `resume` निर्देशों वाली `svc.conf` फ़ाइलें पढ़ता है; POSA2 पैटर्न को इसी पर आधारित करता है।
- OSGi फ़्रेमवर्क, जहाँ बंडल रन टाइम पर install, start, stop, update और uninstall से गुज़रते हैं।
- Linux लोड करने योग्य कर्नेल मॉड्यूल, कर्नेल चलते समय `modprobe` और `rmmod` से लोड और हटाए जाते हैं।
- Windows सर्विस नियंत्रण, जहाँ Service Control Manager एक समान नियंत्रण इंटरफ़ेस के ज़रिए सेवाओं को शुरू, बंद, रोकता और जारी करता है; POSA2 इसे एक ज्ञात उपयोग के रूप में उद्धृत करता है।
- Unix `inetd` सुपरसर्वर, जो `SIGHUP` पर अपना कॉन्फ़िगरेशन पढ़ता है और माँग पर सेवाएँ शुरू करता है।

## संबंधित पैटर्न

- [प्लगइन](../प्लगइन/): कॉन्फ़िगरेशन से एक कार्यान्वयन चुनता है, आमतौर पर स्टार्टअप पर एक बार; कंपोनेंट कॉन्फ़िगरेटर रन-टाइम जीवनचक्र नियंत्रण जोड़ता है।
- [माइक्रोकर्नेल आर्किटेक्चर](../माइक्रोकर्नेल-आर्किटेक्चर/): आंतरिक और बाहरी सर्वर से विस्तारित एक न्यूनतम कोर; कंपोनेंट कॉन्फ़िगरेटर उन सर्वर का प्रबंधन करने का एक स्वाभाविक तरीका है।
- [एक्सटेंशन इंटरफ़ेस](../एक्सटेंशन-इंटरफ़ेस/): एक लोड किए गए कंपोनेंट को कई इंटरफ़ेस उजागर करने देता है, ताकि क्लाइंट खोज सकें कि एक नया कॉन्फ़िगर किया गया कंपोनेंट क्या देता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): कोड लोड किए बिना रन टाइम पर व्यवहार बदलता है; अक्सर एक हल्का विकल्प।
- [रजिस्ट्री](../रजिस्ट्री/): कंपोनेंट रिपॉज़िटरी चल रहे कंपोनेंट की एक रजिस्ट्री है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): स्टार्टअप पर कार्यान्वयन जोड़ता है; कंपोनेंट कॉन्फ़िगरेटर उन्हें चलते समय फिर से जोड़ता है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक कॉन्फ़िगर किया गया कंपोनेंट अक्सर उसका उपयोग करने वाले कोड के लिए स्ट्रैटेजी की भूमिका निभाता है।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मानक Component Configurator विवरण। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt और Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2003। ACE Service Configurator फ़्रेमवर्क को गहराई से कवर करती है।
- The ADAPTIVE Communication Environment (ACE)। <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। सरल, स्टार्टअप-समय Plugin पैटर्न के लिए। <https://martinfowler.com/eaaCatalog/plugin.html>
- Wikipedia, “Dynamic loading”। <https://en.wikipedia.org/wiki/Dynamic_loading>
- Wikipedia, “OSGi”। <https://en.wikipedia.org/wiki/OSGi>
- Wikipedia, “Loadable kernel module”। <https://en.wikipedia.org/wiki/Loadable_kernel_module>
