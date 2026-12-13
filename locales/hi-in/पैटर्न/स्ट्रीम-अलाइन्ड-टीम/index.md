---
title: स्ट्रीम-अलाइन्ड टीम
slug: स्ट्रीम-अलाइन्ड-टीम
category: organizational
kind: pattern
summary: व्यावसायिक बदलाव के एक प्रवाह से संरेखित एक दीर्घजीवी, cross-functional टीम, जो विचार से production और संचालन तक इसकी स्वामी है, जितने संभव हो उतने कम handoffs के साथ।
aliases:
  - स्ट्रीम-अलाइन्ड टीम
  - धारा-संरेखित टीम
  - स्ट्रीम टीम
  - प्रोडक्ट टीम
  - मूल्य धारा टीम
  - Stream-Aligned Team
  - Stream Team
  - Product Team
  - Value Stream Team
tags:
  - organization
  - team-topology
  - ownership
  - flow
related:
  - प्लेटफ़ॉर्म-टीम
  - एनेबलिंग-टीम
  - कॉम्प्लिकेटेड-सबसिस्टम-टीम
  - इनवर्स-कॉनवे-मैन्यूवर
  - क्रॉस-फ़ंक्शनल-टीम
  - फ़ीचर-टीम
  - सर्विस-पर-टीम
  - टू-पिज़्ज़ा-टीम
---
# स्ट्रीम-अलाइन्ड टीम

## सारांश

एक stream-aligned टीम काम की एक अकेली, मूल्यवान धारा से संरेखित होती है: एक उत्पाद, एक ग्राहक यात्रा, एक व्यावसायिक क्षमता, या एक उपयोगकर्ता खंड। इसके पास एक बदलाव को विचार से production तक ले जाने और वहाँ इसे चलाने के कौशल और पहुँच है, अन्य टीमों को काम सौंपे बिना। *Team Topologies* में, यह प्राथमिक टीम प्रकार है; बाकी तीन प्रकार stream-aligned टीमों को तेज़ चलने में मदद करने के लिए मौजूद हैं।

## अन्य नाम

स्ट्रीम टीम (Stream team), प्रोडक्ट टीम (product team), या मूल्य धारा टीम (value stream team)। कई संगठन मोटे तौर पर उसी विचार के लिए “product team” या “mission team” उपयोग करते हैं। यह शब्द स्वयं Matthew Skelton और Manuel Pais की *Team Topologies* से आता है, जो एक [value stream](https://en.wikipedia.org/wiki/Value_stream) के lean विचार पर बनती है।

## उद्देश्य

एक टीम को व्यवसाय के एक हिस्से की शुरू से अंत तक ज़िम्मेदारी देकर उसके लिए बदलाव के प्रवाह को अधिकतम करें, ताकि अधिकांश काम उस टीम के अंदर शुरू और समाप्त हो।

## समस्या

एक online किराना कंपनी अपने returns अनुभव को सुधारना चाहती है। ग्राहक शिकायत करते हैं कि refunds में एक सप्ताह लगता है और returns पृष्ठ भ्रमित करने वाला है। वर्तमान संगठन में, काम ऐसे चलता है। एक product manager एक आवश्यकता लिखते हैं। frontend टीम अपने अगले sprint में नया पृष्ठ डिज़ाइन और बनाती है। backend टीम, जो आठ अन्य अनुरोधकर्ताओं की सेवा करती है, अगले महीने के लिए API बदलाव निर्धारित करती है। database टीम schema बदलाव की समीक्षा करती है। QA एक साझा staging वातावरण में पूरी चीज़ का परीक्षण करती है। operations इसे मासिक release window में deploy करती है। जब refunds फिर production में विफल होते हैं, operations backend टीम को page करती है, जो payments integration पर संदेह करती है, जो एक और टीम की है।

हर टीम सक्षम और व्यस्त है। समस्या काम का आकार है: एक छोटे सुधार को पाँच handoffs, पाँच queues, और प्राथमिकताओं के पाँच समूहों के संरेखित होने की ज़रूरत है। lead time पर बनाने का नहीं, प्रतीक्षा का प्रभुत्व है। कोई returns परिणाम का स्वामी नहीं, इसलिए कोई नोटिस नहीं करता कि refund देरी वास्तविक ग्राहक समस्या है, पृष्ठ डिज़ाइन नहीं।

## संदर्भ और प्रभावी कारक

- **handoffs समय और ज्ञान खर्च करते हैं।** टीमों के बीच हर queue प्रतीक्षा जोड़ती है, और हर handoff context खोता है।
- **स्वामित्व गुणवत्ता चलाता है।** जो टीमें वह चलाती हैं जो वे बनाती हैं वे incidents के कारणों को ठीक करती हैं, केवल लक्षणों को नहीं।
- **संज्ञानात्मक भार सीमित है।** एक टीम जो बहुत अधिक domain, बहुत सारी सर्विसों, या बहुत सारी technologies की स्वामी है धीमी होती है और ग़लतियाँ करती है।
- **विशेषज्ञ दुर्लभ हैं।** हर टीम का अपना database विशेषज्ञ, सुरक्षा engineer, या data scientist नहीं हो सकता।
- **व्यावसायिक धाराओं की अलग गतियाँ हैं।** checkout साप्ताहिक बदलता है; tax reporting वार्षिक। एक साझा टीम दोनों लयों की अच्छी तरह सेवा नहीं कर सकती।
- **स्थिरता भरोसा बनाती है।** जो टीमें साथ रहती हैं वे अपना domain और एक-दूसरे को सीखती हैं; प्रति project बनी टीमें हर बार शून्य से शुरू करती हैं।

## समाधान

काम की एक धारा के आसपास एक टीम बनाएँ और इसे वह सब दें जो उस धारा को अपने आप वितरित करने के लिए चाहिए।

- **धारा चुनें।** एक धारा एक उत्पाद (mobile app), एक ग्राहक यात्रा (returns और refunds), एक व्यावसायिक क्षमता (pricing), एक उपयोगकर्ता persona (छोटे व्यवसाय ग्राहक), या एक भूगोल हो सकती है। धारा व्यवसाय के लिए सार्थक होनी चाहिए और एक टीम के संज्ञानात्मक भार में फ़िट होनी चाहिए।
- **टीम को cross-functional बनाएँ।** अधिकांश बदलावों के लिए आवश्यक कौशल शामिल करें: product, design, frontend, backend, परीक्षण, data, और operations ज्ञान। हर व्यक्ति को हर कौशल की ज़रूरत नहीं, लेकिन पूरी टीम को होनी चाहिए।
- **इसे स्वामित्व दें।** टीम अपनी धारा के लिए कोड, डेटा, pipelines, और production संचालन की स्वामी है। यह तय करती है कि सहमत बाधाओं के भीतर चीज़ें कैसे बनानी हैं।
- **इसे दीर्घजीवी और छोटा रखें।** लगभग पाँच से नौ लोगों की एक स्थिर टीम, [टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/) विचार के अनुरूप।
- **इसे समर्थन से घेरें।** एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) self-service infrastructure प्रदान करती है, एक [एनेबलिंग टीम](../एनेबलिंग-टीम/) इसे नई क्षमताएँ सीखने में मदद करती है, और एक [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/) गहरे विशेषज्ञ ज्ञान के क्षेत्रों को संभालती है।

प्रतिभागी हैं:

- **धारा**: ग्राहकों या व्यवसाय के लिए मूल्यवान बदलावों का एक निरंतर प्रवाह।
- **Stream-aligned टीम**: उस धारा की शुरू से अंत तक स्वामी।
- **सहायक टीमें**: platform, enabling, और complicated-subsystem टीमें जो stream-aligned टीम का भार घटाती हैं।
- **टीम interfaces**: APIs, self-service platform उपकरण, और अन्य टीमों के साथ काम करने के प्रलेखित तरीके।

## संरचना

```mermaid
flowchart LR
    C[Customers] --> R[Returns stream-aligned team]
    R --> UI[Returns page]
    R --> SVC[Returns service and data]
    R --> OPS[Dashboards, alerts, on-call]
    P[Platform team] -- X-as-a-Service --> R
    E[Enabling team] -. facilitating, time-boxed .-> R
    CS[Fraud-scoring complicated-subsystem team] -- X-as-a-Service --> SVC
```

ग्राहक ज़रूरतें सीधे returns टीम में बहती हैं, जो पृष्ठ, सर्विस, डेटा, और संचालन की स्वामी है। platform टीम deployment, observability, और databases को self-service उत्पादों के रूप में आपूर्ति करती है। एक enabling टीम कभी-कभी, सीमित समय के लिए मदद करती है। एक complicated-subsystem टीम एक सुपरिभाषित API के ज़रिए fraud scoring प्रदान करती है। लगभग हर returns बदलाव एक box के अंदर शुरू और समाप्त होता है।

## उदाहरण

कोड में “शुरू से अंत तक” कैसा दिखता है? नीचे returns टीम की सर्विस का एक टुकड़ा है। यहाँ सब कुछ उसी टीम का है: domain नियम, HTTP handler, persistence, feature flag, और service level metrics। एकमात्र बाहरी निर्भरताएँ platform टीम द्वारा आपूर्ति संकीर्ण interfaces (metrics, flags) और fraud-scoring subsystem हैं, जिनका टीम सर्विसों के रूप में उपभोग करती है।

```typescript
// Contracts supplied by other teams, consumed as services.
interface Metrics {
  increment(name: string, tags?: Record<string, string>): void;
  timing(name: string, ms: number, tags?: Record<string, string>): void;
}
interface FeatureFlags {
  isEnabled(flag: string, context: { customerId: string }): boolean;
}
interface FraudScoring {
  scoreReturn(input: { customerId: string; orderId: string; amountCents: number }): Promise<{ risk: "low" | "medium" | "high" }>;
}

// Owned by the returns team.
interface ReturnRequest {
  id: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  reason: "damaged" | "wrong-item" | "not-needed";
  status: "requested" | "refunded" | "manual-review";
  createdAt: Date;
}

interface ReturnsRepository {
  save(request: ReturnRequest): Promise<void>;
  countRecentForCustomer(customerId: string, days: number): Promise<number>;
}

interface Refunds {
  refund(orderId: string, amountCents: number, idempotencyKey: string): Promise<void>;
}

export class ReturnsService {
  constructor(
    private readonly repo: ReturnsRepository,
    private readonly refunds: Refunds,
    private readonly fraud: FraudScoring,
    private readonly flags: FeatureFlags,
    private readonly metrics: Metrics,
  ) {}

  async requestReturn(input: Omit<ReturnRequest, "id" | "status" | "createdAt">): Promise<ReturnRequest> {
    const started = performance.now();
    const request: ReturnRequest = { ...input, id: crypto.randomUUID(), status: "requested", createdAt: new Date() };

    // The team's own experiment: instant refunds for low-risk, low-value returns.
    if (this.flags.isEnabled("instant-refunds", { customerId: input.customerId })) {
      const [{ risk }, recent] = await Promise.all([
        this.fraud.scoreReturn(input),
        this.repo.countRecentForCustomer(input.customerId, 30),
      ]);
      if (risk === "low" && recent < 3 && input.amountCents <= 5_000) {
        await this.refunds.refund(input.orderId, input.amountCents, request.id);
        request.status = "refunded";
      } else {
        request.status = "manual-review";
      }
    }

    await this.repo.save(request);
    this.metrics.increment("returns.requested", { status: request.status, reason: input.reason });
    this.metrics.timing("returns.request_latency", performance.now() - started);
    return request;
  }
}
```

टीम इसे अपने HTTP endpoint में जोड़ती है और अपनी pipeline से ship करती है, एक flag के पीछे जिसे यह नियंत्रित करती है:

```typescript
interface HttpRequest { body: unknown; customerId: string }
interface HttpResponse { status: number; body: unknown }

export function makeReturnsHandler(service: ReturnsService) {
  return async (req: HttpRequest): Promise<HttpResponse> => {
    const body = req.body as { orderId?: string; amountCents?: number; reason?: ReturnRequest["reason"] };
    if (!body.orderId || typeof body.amountCents !== "number" || !body.reason) {
      return { status: 400, body: { error: "orderId, amountCents, and reason are required" } };
    }
    const created = await service.requestReturn({
      orderId: body.orderId,
      customerId: req.customerId,
      amountCents: body.amountCents,
      reason: body.reason,
    });
    return { status: 201, body: { id: created.id, status: created.status } };
  };
}
```

इस उदाहरण में कुछ भी चतुर नहीं। मुद्दा यह है कि इसे किसने लिखा। “तत्काल refunds” विचार टीम के अपने refund-latency dashboard को देखने से आया। टीम ने मंगलवार को 5% ग्राहकों के लिए flag चालू किया, बुधवार को metrics देखे, और गुरुवार को rollout चौड़ा किया। किसी अन्य टीम का backlog शामिल नहीं था। इसकी समस्या कथन की पाँच-handoff प्रक्रिया से तुलना करें।

## कब उपयोग करें

- व्यवसाय का एक हिस्सा अक्सर बदलता है और तेज़ प्रतिक्रिया से लाभान्वित होता है, जैसे checkout, onboarding, खोज, या returns।
- आप एक ऐसी धारा की पहचान कर सकते हैं जो ग्राहकों के लिए सार्थक हो और एक टीम के समझने और संचालित करने के लिए पर्याप्त छोटी हो।
- टीमें वर्तमान में अधिकांश बदलावों के लिए एक-दूसरे की प्रतीक्षा करती हैं, और प्रतीक्षाएँ तकनीकी परतों का अनुसरण करती हैं।
- आप [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/) लागू कर रहे हैं और नई संरचना के लिए default टीम आकार चाहिए।
- आप चाहते हैं कि टीमें outputs (बंद tickets) के बजाय परिणामों (refund समय, conversion दर) की स्वामी हों।
- आपके पास एक platform है, या बना रहे हैं, जो टीमों को infrastructure self-serve करने देता है ताकि धारा operations पर अवरुद्ध न हो।

## कब उपयोग न करें

- धारा को गहरे विशेषज्ञ ज्ञान की ज़रूरत है जो केवल कुछ लोगों के पास है, जैसे एक real-time trading engine या एक speech recognition मॉडल। एक [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/) बेहतर फ़िट हो सकती है।
- काम कई धाराओं द्वारा उपयोग अविभेदित infrastructure है। वह एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) का काम है।
- कोई platform नहीं है और टीम को अपना Kubernetes cluster, database operations, और CI system बनाना और चलाना होगा। संज्ञानात्मक भार धारा काम को कुचल देगा।
- संगठन इतना छोटा है कि हर कोई पहले से सब कुछ पर काम करता है। एक टीम पहले से पूरे उत्पाद के लिए stream-aligned है।
- “धारा” एक अल्पकालिक project है। stream-aligned टीमें दीर्घजीवी होने के लिए हैं; एक बार के लिए, एक अस्थायी project टीम सस्ती हो सकती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अधिकांश बदलावों को कोई handoffs नहीं चाहिए, इसलिए lead time गिरता है | हर टीम में व्यापक कौशल चाहिए, जिन्हें भर्ती करना कठिन हो सकता है |
| परिणामों और production का स्पष्ट स्वामित्व | एक platform या समुदाय के बिना टीमों में दोहराए समाधानों का जोखिम |
| ग्राहकों से उस टीम तक तेज़ प्रतिक्रिया जो कार्य कर सकती है | जब विशेषज्ञता टीमों में फैली हो तो विशेषज्ञ गहराई पतली हो सकती है |
| दीर्घजीवी टीमें domain ज्ञान और भरोसा बनाती हैं | ग़लत धारा सीमा चुनना बदलने में महँगा है |
| समन्वय के बजाय टीमें जोड़कर बढ़ता है | platform गुणवत्ता पर भारी निर्भर; इसके बिना, संज्ञानात्मक भार विस्फोटित होता है |

केंद्रीय तनाव स्वायत्तता और संज्ञानात्मक भार के बीच है। एक stream-aligned टीम जितने की स्वामी है, उसे उतने कम handoffs चाहिए, लेकिन उसे उतना अधिक समझना और संचालित करना है। इसे धारा को एक टीम के लिए पर्याप्त संकीर्ण रखकर और जो कुछ धारा के लिए विशिष्ट नहीं उसे कहीं और ले जाकर हल करें: सामान्य infrastructure एक platform को, दुर्लभ विशेषज्ञता एक complicated-subsystem टीम को, और क्षमता अंतरालों को एक enabling टीम से समय-सीमित मदद को।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **धारा का नाम दें, technology का नहीं।** “Returns और refunds” एक धारा है। “Java backend” नहीं।
- **लिखें कि टीम किसकी स्वामी है।** सर्विसें, repositories, dashboards, alerts, और on-call। अस्पष्ट स्वामित्व वह जगह है जहाँ incidents दरारों से गिरते हैं।
- **टीम API परिभाषित करें।** *Team Topologies* सुझाती है कि हर टीम प्रकाशित करे कि इसके साथ कैसे काम करना है: इसकी सर्विसें और दस्तावेज़ीकरण, इसके संचार channels, और यह वर्तमान में किस पर केंद्रित है।
- **संज्ञानात्मक अतिभार पर नज़र रखें।** संकेतों में बढ़ती incident गिनतियाँ, लंबी onboarding, और टीम का कहना “हम वास्तव में नहीं जानते कि वह हिस्सा कैसे काम करता है” शामिल हैं। धारा को बाँटें या काम को सहायक टीमों को ले जाएँ।
- **X-as-a-Service परस्पर क्रियाएँ पसंद करें।** एक stream-aligned टीम को ज़्यादातर स्थिर interfaces के ज़रिए अन्य टीमों की क्षमताओं का उपभोग करना चाहिए। दूसरी टीम के साथ लंबा सहयोग एक संकेत है कि एक सीमा अस्पष्ट है।
- **एक [फ़ीचर टीम](../फ़ीचर-टीम/) से भेद करें।** एक feature टीम पूरे उत्पाद में एक साझा backlog से कोई भी सुविधा उठाती है; एक stream-aligned टीम एक धारा और इसके production व्यवहार की दीर्घकालिक स्वामी है।
- **प्रवाह मापें।** बदलावों के लिए lead time, deployment आवृत्ति, बदलाव विफलता दर, और सेवा बहाल करने का समय, जैसा *Accelerate* द्वारा लोकप्रिय बनाया गया, इस बात के अच्छे संकेतक हैं कि धारा बहती है या नहीं।

## ज्ञात उपयोग

- *टीम टोपोलॉजीज़* (2019) stream-aligned टीम को प्राथमिक टीम प्रकार के रूप में परिभाषित करती है, समर्थन में platform, enabling, और complicated-subsystem टीमों के साथ।
- अमेज़न की सर्विस-स्वामी टीमें जो अपनी सर्विसें बनाती और संचालित करती हैं एक बार-बार उद्धृत पूर्ववर्ती हैं।
- स्पॉटिफ़ाई के “squads”, जिनका वर्णन Henrik Kniberg और Anders Ivarsson ने 2012 में किया, उत्पाद के हिस्सों से संरेखित दीर्घजीवी, cross-functional टीमें थीं।
- मार्टिन फ़ाउलर का martinfowler.com पर व्यावसायिक-क्षमता-केंद्रित टीमों का वर्णन उसी आकार और इसकी सीमाओं पर चर्चा करता है।

## संबंधित पैटर्न

- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): self-service क्षमताएँ प्रदान करती है जो stream-aligned टीमों को उनकी धारा पर केंद्रित रखती हैं।
- [एनेबलिंग टीम](../एनेबलिंग-टीम/): stream-aligned टीमों को नए कौशल प्राप्त करने में मदद करती है, फिर हट जाती है।
- [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/): विशेषज्ञ घटकों की स्वामी है जिनका stream-aligned टीमें उपभोग करती हैं।
- [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/): जानबूझकर पुनर्गठन जो आमतौर पर stream-aligned टीमें बनाता है।
- [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/): कौशल मिश्रण जो शुरू से अंत तक स्वामित्व संभव बनाता है।
- [फ़ीचर टीम](../फ़ीचर-टीम/): एक संबंधित टीम आकार जो एक धारा के बजाय पूरे उत्पाद में काम करता है।
- [सर्विस पर टीम](../सर्विस-पर-टीम/): सर्विस स्वामित्व नियम जिसका stream-aligned टीमें एक microservice architecture में पालन करती हैं।
- [टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/): आकार दिशानिर्देश जो stream-aligned टीमों को छोटा रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Team Topologies, “Key Concepts”। <https://teamtopologies.com/key-concepts>
- Martin Fowler, “Team Topologies”, martinfowler.com, 2023। <https://martinfowler.com/bliki/TeamTopologies.html>
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Henrik Kniberg और Anders Ivarsson, “Scaling Agile @ Spotify with Tribes, Squads, Chapters & Guilds”, 2012।
- Mik Kersten, *Project to Product: How to Survive and Thrive in the Age of Digital Disruption with the Flow Framework*, IT Revolution, 2018।
- Melvin E. Conway, “How Do Committees Invent?”, *Datamation*, अप्रैल 1968। <https://www.melconway.com/Home/Committees_Paper.html>
