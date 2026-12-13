---
title: सर्विस पर टीम
slug: सर्विस-पर-टीम
category: microservices
kind: pattern
summary: हर टीम को एक बिज़नेस क्षमता लागू करने वाली एक सर्विस, या सर्विसों के एक छोटे समूह, का एकमात्र स्वामित्व दें, ताकि टीम दूसरों के साथ समन्वय किए बिना उसे बदल और तैनात कर सके।
aliases:
  - प्रति टीम सर्विस
  - टीम-स्वामित्व वाली सर्विस
  - आप बनाएँ आप चलाएँ
  - Service per Team
  - Team-Owned Service
  - You Build It
  - You Run It
tags:
  - microservices
  - organization
  - team-topology
  - ownership
related:
  - कॉनवे-का-नियम
  - इनवर्स-कॉनवे-मैन्यूवर
  - टू-पिज़्ज़ा-टीम
  - व्यावसायिक-क्षमता-के-अनुसार-विभाजन
  - सबडोमेन-के-अनुसार-विभाजन
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - माइक्रोसर्विस-आर्किटेक्चर
  - मॉड्यूलर-मोनोलिथ
---
# सर्विस पर टीम

## सारांश

प्रति टीम सर्विस कहता है कि हर सर्विस ठीक एक टीम के स्वामित्व में है, और हर टीम एक बिज़नेस क्षमता या उपडोमेन से संरेखित एक सर्विस (या सर्विसों के एक छोटे समूह) की मालिक है। टीम अपनी सर्विस डिज़ाइन, निर्माण, तैनात, और संचालित करती है, और दूसरी टीमें उससे केवल उसके API के ज़रिए बातचीत करती हैं। मुद्दा स्वायत्तता है: एक टीम किसी और की प्रतीक्षा किए बिना एक बदलाव को विचार से production तक पहुँचा सकती है।

## अन्य नाम

टीम-स्वामित्व वाली सर्विस (team-owned service)। “आप बनाएँ, आप चलाएँ” (you build it, you run it), वह वाक्यांश जिसे वर्नर वोगल्स ने अमेज़न की प्रथाओं के बारे में 2006 के एक साक्षात्कार में उपयोग किया, विचार के परिचालन आधे हिस्से को पकड़ता है।

## उद्देश्य

सर्विस सीमाओं और टीम सीमाओं को एक जैसा बनाएँ, ताकि बिज़नेस के एक हिस्से के लिए ज़िम्मेदार टीम उसके सारे कोड और डेटा को नियंत्रित करे, और टीमों के बीच समन्वय साझा कोड और संयुक्त releases के बजाय स्थिर APIs के ज़रिए हो।

## समस्या

एक भुगतान कंपनी के पास बारह सर्विसों पर काम करने वाले 80 engineers हैं। स्वामित्व अस्पष्ट है। checkout सर्विस में पिछली तिमाही में नौ टीमों के commits हैं। fraud टीम ने एक साझा सत्यापन library बदली, और production में तीन सर्विसें टूटीं। जब ledger सर्विस रात 3 बजे page करती है, तो प्लेटफ़ॉर्म टीम के on-call engineer ने उसका कोड कभी नहीं पढ़ा। हर release को एक समन्वय बैठक चाहिए क्योंकि कोई निश्चित नहीं कि किसका बदलाव किस सर्विस में है।

monolith को सर्विसों में बाँटने से टीमों को स्वतंत्र रूप से आगे बढ़ने देना था। इसके बजाय, टीमों को अभी भी तालमेल करना पड़ता है, क्योंकि सर्विसें किसी विशेष की नहीं हैं। एक microservice जिसे पाँच टीमें संपादित करती हैं, नेटवर्क कॉलों वाला एक monolith है।

## संदर्भ और प्रभावी कारक

- **टीम स्वायत्तता।** टीमें सबसे तेज़ चलती हैं जब वे दूसरी टीमों की अनुमति के बिना बदल, टेस्ट, और तैनात कर सकती हैं।
- **संज्ञानात्मक भार।** एक टीम केवल सीमित मात्रा में software को अच्छी तरह समझ और संचालित कर सकती है।
- **[कॉनवे का नियम](../कॉनवे-का-नियम/)।** सिस्टम संरचना संगठन की संचार संरचना को प्रतिबिंबित करती है, चाहे आप इसकी योजना बनाएँ या नहीं।
- **जवाबदेही।** किसी को हर सर्विस की विश्वसनीयता, सुरक्षा, और विकास के लिए उत्तर देना होगा।
- **असमान काम।** बिज़नेस माँग समान रूप से नहीं फैली; कुछ क्षमताओं को इस तिमाही तीन टीमों जितना काम चाहिए और अगली तिमाही लगभग कुछ नहीं।
- **सीमाओं के पार सहयोग।** सर्विसों में फैले फ़ीचरों के लिए अभी भी टीमों को APIs और समय पर सहमत होना होगा।

## समाधान

हर सर्विस को एक स्वामी टीम सौंपें, और सर्विसों को इस तरह आकार दें कि हर टीम का स्वामित्व एक बिज़नेस क्षेत्र के बारे में हो। एक टीम आमतौर पर एक सर्विस की मालिक है; वह कुछ निकट से संबंधित सर्विसों की मालिक हो सकती है, लेकिन एक सर्विस के कभी दो मालिक नहीं होते।

स्वामित्व का मतलब है टीम:

- सर्विस का आंतरिक डिज़ाइन, भाषा, और डेटा भंडार तय करती है;
- अपनी repository और pipeline के commit और deploy अधिकार रखती है;
- सर्विस को production में चलाती है और उसके लिए on call है;
- सर्विस का API प्रकाशित और versioned करती है, और उसे उपभोक्ताओं के लिए पीछे-संगत रखती है।

दूसरी टीमें जिन्हें एक बदलाव चाहिए वे उसे माँगती हैं, या एक pull request से योगदान करती हैं जिसकी मालिक समीक्षा करते हैं, जैसे आप एक open-source परियोजना में योगदान करेंगे।

प्रतिभागी हैं:

- **टीम**: एक लंबे समय तक चलने वाला, cross-functional समूह, आसानी से संवाद करने के लिए पर्याप्त छोटा। [टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/) अनुमान आकार तय करता है।
- **सर्विस**: टीम के स्वामित्व वाली तैनाती योग्य इकाई, [व्यावसायिक क्षमता के अनुसार विभाजन](../व्यावसायिक-क्षमता-के-अनुसार-विभाजन/) या [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/) द्वारा खींची गई।
- **API अनुबंध**: दूसरी टीमों द्वारा सर्विस उपयोग करने का एकमात्र समर्थित तरीक़ा; अक्सर [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) द्वारा संरक्षित।
- **स्वामित्व रिकॉर्ड**: एक सर्विस catalog प्रविष्टि जो बताती है कि किसका क्या है, पहुँच नियंत्रण, alert routing, और प्रश्नों के लिए उपयोग।

यह अपने पड़ोसियों से कैसे भिन्न है: [कॉनवे का नियम](../कॉनवे-का-नियम/) यह अवलोकन है कि संगठन अपने जैसे आकार के सिस्टम उत्पन्न करते हैं। [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/) वांछित आर्किटेक्चर पाने के लिए टीमों को फिर से आकार देने की रणनीति है। टू-पिज़्ज़ा टीम टीम आकार के बारे में है। प्रति टीम सर्विस वह ठोस स्वामित्व नियम है जो एक टीम को उस कोड से जोड़ता है जिसे वह नियंत्रित करती है।

## संरचना

```mermaid
flowchart LR
    subgraph T1[Checkout team]
        S1[Checkout service]
    end
    subgraph T2[Ledger team]
        S2[Ledger service]
    end
    subgraph T3[Fraud team]
        S3[Fraud scoring service]
        S3b[Fraud rules admin]
    end
    S1 -- API --> S2
    S1 -- API --> S3
    S3b -- events --> S3
```

हर टीम box में केवल वे सर्विसें हैं जिनकी वह मालिक है, और हर सर्विस ठीक एक box में बैठती है। तीर टीम सीमाओं को केवल प्रकाशित APIs या इवेंट के ज़रिए पार करते हैं। fraud टीम दो निकट से संबंधित सर्विसों की मालिक है; यह ठीक है, जब तक कोई और उनके किसी हिस्से का मालिक न हो।

## उदाहरण

स्वामित्व को सच रहने के लिए मशीन-पठनीय होना चाहिए। यह catalog जाँच continuous integration में हर सर्विस की metadata फ़ाइल पर चलती है। यह एकल स्वामित्व लागू करती है, सीमित करती है कि एक टीम कितने की मालिक है, और उसी रिकॉर्ड से alert routing और आवश्यक समीक्षक व्युत्पन्न करती है।

```typescript
export interface ServiceRecord {
  name: string;
  owner: string;            // exactly one team
  capability: string;
  tier: 1 | 2 | 3;          // 1 = customer-facing, paged 24x7
  repository: string;
}

export interface Team {
  name: string;
  members: readonly string[];
  onCallSchedule: string;
  maxServices: number;      // agreed cognitive-load budget
}

export class OwnershipCatalog {
  private readonly teams: Map<string, Team>;

  constructor(teams: readonly Team[], private readonly services: readonly ServiceRecord[]) {
    this.teams = new Map(teams.map((t) => [t.name, t]));
  }

  validate(): string[] {
    const problems: string[] = [];
    const seen = new Map<string, string>();

    for (const service of this.services) {
      const previous = seen.get(service.name);
      if (previous) problems.push(`${service.name} is claimed by both ${previous} and ${service.owner}`);
      seen.set(service.name, service.owner);

      const team = this.teams.get(service.owner);
      if (!team) problems.push(`${service.name} is owned by unknown team "${service.owner}"`);
      else if (team.members.length > 10) problems.push(`${team.name} has ${team.members.length} members; split the team`);
    }

    for (const team of this.teams.values()) {
      const owned = this.services.filter((s) => s.owner === team.name);
      if (owned.length > team.maxServices) {
        problems.push(`${team.name} owns ${owned.length} services, budget is ${team.maxServices}`);
      }
      const capabilities = new Set(owned.map((s) => s.capability));
      if (capabilities.size > 1) {
        problems.push(`${team.name} spans capabilities: ${[...capabilities].join(", ")}`);
      }
    }
    return problems;
  }

  ownerOf(serviceName: string): Team {
    const record = this.services.find((s) => s.name === serviceName);
    const team = record && this.teams.get(record.owner);
    if (!team) throw new Error(`no owner for ${serviceName}`);
    return team;
  }

  alertRoute(serviceName: string): { schedule: string; urgent: boolean } {
    const record = this.services.find((s) => s.name === serviceName);
    return { schedule: this.ownerOf(serviceName).onCallSchedule, urgent: record?.tier === 1 };
  }
}

// Usage in CI and in the alerting pipeline.
const catalog = new OwnershipCatalog(
  [
    { name: "checkout", members: ["ana", "bo", "chen", "dev", "eli"], onCallSchedule: "checkout-primary", maxServices: 2 },
    { name: "ledger", members: ["fay", "gus", "hana", "ivo"], onCallSchedule: "ledger-primary", maxServices: 2 },
    { name: "fraud", members: ["jo", "kai", "lena", "mo", "nia"], onCallSchedule: "fraud-primary", maxServices: 3 },
  ],
  [
    { name: "checkout-service", owner: "checkout", capability: "checkout", tier: 1, repository: "git@example.com:pay/checkout.git" },
    { name: "ledger-service", owner: "ledger", capability: "accounting", tier: 1, repository: "git@example.com:pay/ledger.git" },
    { name: "fraud-scoring", owner: "fraud", capability: "fraud", tier: 1, repository: "git@example.com:pay/fraud-scoring.git" },
    { name: "fraud-rules-admin", owner: "fraud", capability: "fraud", tier: 3, repository: "git@example.com:pay/fraud-rules.git" },
  ],
);

const problems = catalog.validate();
if (problems.length > 0) throw new Error(`Ownership check failed:\n${problems.join("\n")}`);

console.log(catalog.alertRoute("ledger-service")); // { schedule: "ledger-primary", urgent: true }
```

catalog जान-बूझकर उबाऊ है। एक बार यह मौजूद हो, तो वही डेटा repository अनुमतियाँ (केवल स्वामी टीम merge कर सकती है), एक CODEOWNERS फ़ाइल, alert routing, और “ledger API के बारे में मैं किससे पूछूँ?” का उत्तर चलाता है। क्षमता जाँच एक सामान्य भटकाव पकड़ती है: एक टीम चुपचाप एक असंबंधित सर्विस उठा लेती है क्योंकि उसके पास अतिरिक्त क्षमता थी, जो धीरे-धीरे उसका ध्यान पतला करता है।

## कब उपयोग करें

- आपके पास कई टीमें हैं, लगभग पाँच या अधिक, एक उत्पाद पर काम करती हुई और एक-दूसरे को धीमा करती हुई।
- सर्विस सीमाएँ पहले से क्षमता- या उपडोमेन-संरेखित हैं, या आप उन्हें खींचने वाले हैं।
- आप चाहते हैं कि टीमें production संचालन की मालिक हों, सर्विसों को एक अलग संचालन समूह को न सौंपें।
- बार-बार, स्वतंत्र तैनाती एक लक्ष्य है, और संयुक्त release trains bottleneck हैं।
- घटनाओं और सुरक्षा सुधारों के लिए जवाबदेही आज अस्पष्ट है।

## कब उपयोग न करें

- आपके पास एक या दो टीमें हैं। module स्वामित्व वाला एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) कहीं कम infrastructure के साथ अधिकांश स्वायत्तता देता है।
- काम पर cross-cutting पहलों का प्रभुत्व है जो हर तिमाही हर सर्विस को छूती हैं। निश्चित स्वामित्व कतारें बनाएगा; पहले सीमाओं पर फिर से विचार करें।
- टीमें production सर्विसें चलाने के लिए बहुत छोटी या बहुत कनिष्ठ हैं, और इसे आसान बनाने को कोई प्लेटफ़ॉर्म टीम नहीं।
- संगठन हर कुछ महीनों में लोगों को टीमों के बीच फिर से सौंपता है। स्वामित्व को कुछ अर्थ रखने के लिए लंबे समय तक चलने वाली टीमें चाहिए।
- आप “सबको स्वामित्व देने” के लिए प्रति engineer एक सर्विस बनाने के लालच में हैं। यह सर्विसों को टीमों के संचालित करने की क्षमता से कहीं अधिक गुणा करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| टीमें स्वतंत्र रूप से बदलती और तैनात करती हैं | कई सर्विसों में फैले फ़ीचरों को cross-team योजना चाहिए |
| विश्वसनीयता, सुरक्षा, और roadmap के लिए स्पष्ट जवाबदेही | व्यस्त टीमें उन पर निर्भर सबके लिए bottlenecks बनती हैं |
| हर टीम में गहरी विशेषज्ञता बनती है | ज्ञान के द्वीप: टीम के बाहर कुछ ही लोग सर्विस समझते हैं |
| कम merge conflicts और समन्वय बैठकें | टीमों में दोहराया प्रयास (समान tooling, libraries, प्रथाएँ) |
| टीम और सर्विस सीमाएँ कॉनवे के नियम के ज़रिए एक-दूसरे को मज़बूत करती हैं | पुनर्गठन महँगे बनते हैं क्योंकि वे सर्विस स्वामित्व को भी हिलाते हैं |

केंद्रीय तनाव स्वायत्तता और काम के प्रवाह के बीच है। निश्चित स्वामित्व हर टीम को अपनी सीमा के अंदर तेज़ चलने देता है, लेकिन बिज़नेस माँग सीमाओं का सम्मान नहीं करती। जब एक क्षमता को उसकी टीम की क्षमता से अधिक काम चाहिए, तो दूसरी टीमें या तो प्रतीक्षा करती हैं या एक ऐसी सर्विस को संपादित करने के लालच में आती हैं जिसकी वे मालिक नहीं। इसे सोच-समझकर संभालें: एक inner-source योगदान मॉडल, जहाँ बाहरी लोग बदलाव जमा करते हैं जिनकी मालिक समीक्षा करते हैं, मालिकों को एक कठोर bottleneck बनाए बिना एकल स्वामित्व रखता है। अगर एक सीमा लगातार यह घर्षण पैदा करती है, तो विघटन ग़लत है, और सुधार सीमा हिलाना है, स्वामित्व छोड़ना नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्वामित्व लिखें।** एक सर्विस catalog उपयोग करें (Backstage एक सामान्य open-source विकल्प है) और उसे version control में रखें।
- **इसे tooling से लागू करें।** repository अनुमतियाँ, CODEOWNERS फ़ाइलें, और तैनाती pipelines सभी को एक ही स्वामित्व डेटा से पढ़ना चाहिए।
- **संज्ञानात्मक भार का बजट बनाएँ।** सहमत हों कि एक टीम कितनी सर्विसों की अच्छी तरह मालिक हो सकती है। स्केल्टन और पाइस की Team Topologies संज्ञानात्मक भार को प्राथमिक आकार बाधा बनाती है।
- **एक प्लेटफ़ॉर्म में निवेश करें।** टीमें अपनी सर्विसें तभी चला सकती हैं जब तैनाती, अवलोकनीयता, और on-call tooling self-service हों। एक प्लेटफ़ॉर्म टीम प्रति टीम सर्विस को वहनीय बनाती है।
- **APIs को अनुबंधों से सुरक्षित करें।** consumer-driven contract tests मालिकों को आंतरिक हिस्से स्वतंत्र रूप से बदलने देते हैं जबकि release से पहले तोड़ने वाले API बदलाव पकड़ते हैं।
- **अनाथों की योजना बनाएँ।** जब एक टीम भंग होती है, तो उसकी सर्विसें स्पष्ट रूप से फिर से सौंपें। production में एक बिना-मालिक सर्विस एक घटना है जो होने की प्रतीक्षा में है।

## ज्ञात उपयोग

- अमेज़न की two-pizza टीमें सर्विसों की शुरू से अंत तक मालिक हैं; वर्नर वोगल्स ने जिम ग्रे के साथ 2006 के एक ACM Queue साक्षात्कार में “आप बनाएँ, आप चलाएँ” प्रथा का वर्णन किया।
- स्पॉटिफ़ाई के व्यापक रूप से चर्चित squad मॉडल ने हर squad को उत्पाद के हिस्सों का दीर्घकालिक स्वामित्व दिया, और स्पॉटिफ़ाई ने Backstage, अपना developer portal, आंशिक रूप से उस स्वामित्व को दर्ज और उजागर करने के लिए बनाया।
- क्रिस रिचर्डसन का microservices.io catalog प्रति टीम सर्विस को उन विघटन पैटर्नों के साथ एक पैटर्न के रूप में सूचीबद्ध करता है जो स्वामित्व के लिए सर्विसें उत्पन्न करते हैं।

## संबंधित पैटर्न

- [कॉनवे का नियम](../कॉनवे-का-नियम/): वह बल जिसके साथ यह पैटर्न काम करता है, विरुद्ध नहीं।
- [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/): एक वांछित आर्किटेक्चर उत्पन्न करने के लिए टीमों को फिर से आकार देना; प्रति टीम सर्विस अक्सर परिणाम है।
- [टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/): हर सर्विस की मालिक टीम का आकार तय करता है।
- [व्यावसायिक क्षमता के अनुसार विभाजन](../व्यावसायिक-क्षमता-के-अनुसार-विभाजन/) और [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/): वे सर्विस सीमाएँ उत्पन्न करते हैं जिनकी टीमें मालिक हैं।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): समन्वय बैठकों के बिना cross-team APIs को स्थिर रखते हैं।
- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): वह आर्किटेक्चर शैली जिसका यह स्वामित्व मॉडल समर्थन करता है।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): एक तैनाती योग्य इकाई के अंदर वही टीम-से-module स्वामित्व लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, “Pattern: Service per team”, microservices.io। <https://microservices.io/patterns/decomposition/service-per-team.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 1। <https://www.manning.com/books/microservices-patterns>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Melvin E. Conway, “How Do Committees Invent?”, *Datamation*, अप्रैल 1968।
- Martin Fowler, “Conway's Law”, martinfowler.com। <https://martinfowler.com/bliki/ConwaysLaw.html>
- Martin Fowler, “Two Pizza Team”, martinfowler.com। <https://martinfowler.com/bliki/TwoPizzaTeam.html>
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Jim Gray, “A Conversation with Werner Vogels”, *ACM Queue*, खंड 4, अंक 4, 2006।
- Thoughtworks Technology Radar, “Inverse Conway Maneuver”। <https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- Wikipedia, “Conway's law”। <https://en.wikipedia.org/wiki/Conway%27s_law>
