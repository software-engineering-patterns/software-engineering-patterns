---
title: इवेंट स्टॉर्मिंग
slug: इवेंट-स्टॉर्मिंग
category: domain-driven-design
kind: pattern
summary: एक सहयोगी workshop जिसमें developers और domain विशेषज्ञ एक व्यावसायिक प्रक्रिया को sticky notes पर domain events की एक समयरेखा के रूप में map करते हैं, domain, उसकी समस्याओं, और उसकी सीमाओं को जल्दी खोजने के लिए।
aliases:
  - इवेंट स्टॉर्मिंग
  - इवेंटस्टॉर्मिंग
  - Event Storming
  - EventStorming
  - Event Storm
tags:
  - collaborative-modeling
  - workshop
  - domain-discovery
  - strategic-design
related:
  - डोमेन-इवेंट
  - बाउंडेड-कॉन्टेक्स्ट
  - सर्वव्यापी-भाषा
  - एग्रीगेट
  - कोर-डोमेन
  - कॉन्टेक्स्ट-मैप
  - इवेंट-सोर्सिंग
  - यूज़र-स्टोरी
---
# इवेंट स्टॉर्मिंग

## सारांश

Event Storming Alberto Brandolini द्वारा बनाया एक workshop प्रारूप है जिसमें वे लोग जो एक व्यवसाय को जानते हैं और वे लोग जो उसका software बनाते हैं एक बहुत लंबी दीवार पर साथ मिलकर एक प्रक्रिया मॉडल करते हैं। वे नारंगी sticky notes पर domain events (जो हुआ, भूतकाल में, जैसे “Order Placed”) लिखकर शुरू करते हैं, उन्हें एक समयरेखा पर व्यवस्थित करते हैं, और फिर commands, actors, policies, बाहरी सिस्टम, और खुले प्रश्नों की परतें जोड़ते हैं। कुछ घंटों में यह साझा समझ, असहमतियाँ, और स्वाभाविक सीमाएँ सामने लाता है जिन्हें खोजने में साक्षात्कारों के हफ़्ते लगते।

## अन्य नाम

इवेंटस्टॉर्मिंग (EventStorming; Brandolini की अपनी वर्तनी, एक शब्द के रूप में)। अभ्यासकर्ता एक अकेले session के लिए “an event storm” भी कहते हैं।

## उद्देश्य

एक व्यावसायिक domain की एक साझा, स्पष्ट समझ तेज़ी से बनाएँ, प्रासंगिक ज्ञान वाले हर व्यक्ति को एक कमरे में रखकर और उन्हें domain के व्यवहार को समय में events के रूप में मॉडल करने देकर, ताकि किसी के कोड लिखने से पहले अंतराल, संघर्ष, और सीमाएँ दृश्यमान हो जाएँ।

## समस्या

एक online खुदरा विक्रेता अपनी returns प्रक्रिया फिर से बनाना चाहता है। आज returns एक पुराने back-office application, warehouse spreadsheets के एक समूह, और बहुत सारे email के ज़रिए चलते हैं। engineering को हर विभाग का अलग से साक्षात्कार करने के बाद एक business analyst द्वारा लिखा एक 40-पृष्ठ आवश्यकता दस्तावेज़ मिला है।

दस्तावेज़ सावधान है और फिर भी उन तरीक़ों से ग़लत है जिन्हें कोई नहीं देख सकता। ग्राहक सेवा मानती है कि courier द्वारा पार्सल scan करते ही एक refund जारी होता है। finance मानता है कि refunds तब तक प्रतीक्षा करते हैं जब तक warehouse वस्तु का निरीक्षण नहीं करता। warehouse जानता है कि क्षतिग्रस्त वस्तुएँ एक liquidation भागीदार को जाती हैं जिसके credit notes का finance कभी मिलान नहीं करता। हर विभाग ने अपने टुकड़े का सटीक वर्णन किया। किसी ने handoffs का वर्णन नहीं किया, क्योंकि कोई एक व्यक्ति उनका स्वामी नहीं, और analyst के पास कभी वे सब एक कमरे में नहीं थे।

अगर engineering इस दस्तावेज़ से बनाता है, तो यह एक-एक production घटना करके विरोधाभास खोजेगा। अगर यह और साक्षात्कार निर्धारित करता है, तो यह और सटीक टुकड़े एकत्र करेगा और फिर भी जोड़ चूक जाएगा। टीम को पूरी प्रक्रिया को एक बार में दृश्यमान बनाने का एक तरीक़ा चाहिए, उन लोगों को जो हर एक इसका एक टुकड़ा रखते हैं, इतना सस्ता कि इसे इसी सप्ताह किया जा सके।

## संदर्भ और प्रभावी कारक

- **ज्ञान वितरित है।** कोई एक व्यक्ति end-to-end प्रक्रिया नहीं समझता; यह कई दिमाग़ों और विभागों में रहती है।
- **विनिर्देश असहमति छिपाते हैं।** अलग साक्षात्कारों से लिखे दस्तावेज़ उन जगहों को चिकना कर देते हैं जहाँ लोगों के मानसिक मॉडल टकराते हैं।
- **विशेषज्ञों का समय दुर्लभ है।** आपको सही लोगों का एक दिन मिल सकता है, एक महीना नहीं।
- **तकनीकी संकेतन लोगों को बाहर करता है।** UML और डेटा मॉडल developers को आमंत्रित करते हैं और बाक़ी सबको चुप कराते हैं।
- **शुरुआत में व्यवहार संरचना से अधिक मायने रखता है।** क्या होता है, किस क्रम में, और क्यों, एक domain के बारे में उसकी संज्ञाओं से अधिक प्रकट करता है।
- **workshops पटरी से उतर सकते हैं।** सुविधा के बिना, सबसे ऊँची आवाज़ या सबसे वरिष्ठ व्यक्ति मॉडल को आकार देता है।

## समाधान

लोगों के सही मिश्रण (domain विशेषज्ञ, developers, product, operations, कभी-कभी ग्राहक) को आमंत्रित करें, उन्हें एक असीमित मॉडलिंग सतह दें जैसे काग़ज़ का एक लंबा रोल या एक बड़ा digital whiteboard, कुछ रंगों में बहुत सारे sticky notes, और markers। फिर दौरों में मॉडल करें, हर एक एक परत जोड़ता है:

1. **अराजक अन्वेषण।** हर कोई प्रक्रिया के लिए प्रासंगिक [डोमेन इवेंट](../डोमेन-इवेंट/) लिखता है, प्रति sticky note एक, भूतकाल में व्यक्त: “Return Requested”, “Parcel Received”, “Item Inspected”, “Refund Issued”। अभी कोई चर्चा नहीं, कोई क्रम नहीं, गुणवत्ता पर मात्रा।
2. **समयरेखा लागू करें।** events को समय में बाएँ से दाएँ व्यवस्थित करें। दोहराव और असहमतियाँ उभरती हैं: एक ही event के दो नाम, या दो विभाग एक ही event को अलग जगहों पर रखते हुए।
3. **hot spots चिह्नित करें।** कुछ भी भ्रमित करने वाला, विवादित, या दर्दनाक एक hot spot note (अक्सर चमकीला गुलाबी या लाल) पाता है। “कौन तय करता है कि एक वस्तु क्षतिग्रस्त है?” “Refunds में 14 दिन लगते हैं और ग्राहक इससे नफ़रत करते हैं।”
4. **लोग और सिस्टम जोड़ें।** उन actors को नोट करें जो events trigger करते हैं और शामिल बाहरी सिस्टम, जैसे courier या भुगतान provider।
5. **निर्णायक events और सीमाएँ खोजें।** कुछ events चरण के एक स्पष्ट बदलाव को चिह्नित करते हैं (“Item Inspected”) और समयरेखा को अलग भाषा और स्वामियों वाले क्षेत्रों में विभाजित करते हैं। ये [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) के उम्मीदवार हैं।
6. **जहाँ मायने रखता है वहाँ गहरे जाएँ।** एक process-स्तरीय या design-स्तरीय session के लिए, commands (नीला), events पर प्रतिक्रिया करने वाली policies (“जब भी एक वस्तु निरीक्षण पास करे, एक refund जारी करें”, बैंगनी), निर्णयों को सूचित करने वाले read models (हरा), और commands को स्वीकार या अस्वीकार करने वाले [एग्रीगेट](../एग्रीगेट/) या नियम (बड़ा हल्का पीला) जोड़ें।

Brandolini तीन मुख्य रूपों का वर्णन करते हैं जो इसी व्याकरण को अलग गहराइयों पर लागू करते हैं:

- **Big Picture**: एक पूरी व्यावसायिक लाइन, कई विभाग, खोज, hot spots, और सीमाओं पर केंद्रित।
- **Process Modeling**: विस्तार में एक प्रक्रिया, commands, policies, और read models के साथ।
- **Software Design**: वास्तविक मॉडल डिज़ाइन करना, aggregates और उनके नियम जोड़ना, कोड के क़रीब।

प्रतिभागी हैं:

- **सुविधाकर्ता**: स्थान तैयार करता है, ज़रूरत होने पर संकेतन समझाता है, और समूह को चलता रखता है।
- **Domain विशेषज्ञ**: ज्ञान और शब्दावली देते हैं।
- **Developers और डिज़ाइनर**: प्रश्न पूछते हैं, धारणाओं को चुनौती देते हैं, और बाद में मॉडल को software में बदलते हैं।
- **दीवार**: साझा, दृश्यमान मॉडल जिसे हर कोई संपादित करता है।

ऊपर की रंग परंपराएँ सामान्य हैं लेकिन एक मानक नहीं; Brandolini का अपना संकेतन वर्षों में विकसित हुआ है। एक legend चुनें, इसे दीवार पर लगाएँ, और session के भीतर सुसंगत रहें।

## संरचना

```mermaid
flowchart LR
    A([Customer]) --> C1[Request Return]
    C1 --> E1{{Return Requested}}
    E1 --> P1[/Policy: whenever a return is requested, issue a label/]
    P1 --> C2[Issue Return Label]
    C2 --> X1[(Courier system)]
    X1 --> E2{{Return Label Issued}}
    E2 --> E3{{Parcel Received}}
    E3 --> C3[Record Inspection]
    C3 --> E4{{Item Inspected}}
    E4 --> P2[/Policy: if resellable, refund in full/]
    P2 --> C4[Issue Refund]
    C4 --> E5{{Refund Issued}}
    H>Hot spot: who decides damage?] -.- E4
```

diagram को बाएँ से दाएँ पढ़ें, जैसे आप दीवार पढ़ेंगे। actors commands जारी करते हैं। commands, अगर स्वीकार हों, events पैदा करते हैं (यहाँ षट्भुज नारंगी stickies का प्रतिनिधित्व करते हैं)। policies events पर प्रतिक्रिया करते हुए आगे के commands जारी करती हैं, कभी-कभी बाहरी सिस्टमों के ज़रिए। hot spot उस event से जुड़ा है जहाँ समूह असहमत था। इस श्रृंखला में अंतराल, जैसे बिना कारण का एक event या बिना परिणाम का एक command, ठीक वही हैं जिन्हें उजागर करने के लिए session है।

## उदाहरण

Event Storming स्वयं लोगों और काग़ज़ के साथ होता है, कोड के साथ नहीं। developers के लिए इसका मूल्य यह है कि एक design-स्तरीय session कितनी सीधे software में अनुवादित होता है। मान लीजिए returns session ने यह प्रवाह दिया, और समूह सहमत हुआ कि एक “return case” नियम लागू करता है। यहाँ एक TypeScript मॉडल है जो दीवार का निकटता से अनुसरण करता है।

```typescript
// Domain events: the orange stickies, named exactly as on the wall.
export type ReturnEvent =
  | { type: "ReturnRequested"; returnId: string; orderId: string; sku: string; reason: string; at: Date }
  | { type: "ReturnLabelIssued"; returnId: string; trackingNumber: string; at: Date }
  | { type: "ParcelReceived"; returnId: string; warehouseId: string; at: Date }
  | { type: "ItemInspected"; returnId: string; condition: "resellable" | "damaged"; at: Date }
  | { type: "RefundIssued"; returnId: string; amountCents: number; at: Date };

// Commands: the blue stickies.
export type ReturnCommand =
  | { type: "RequestReturn"; returnId: string; orderId: string; sku: string; reason: string; deliveredAt: Date }
  | { type: "RecordInspection"; returnId: string; condition: "resellable" | "damaged" }
  | { type: "IssueRefund"; returnId: string; amountCents: number };

export class ReturnRejected extends Error {}

const RETURN_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

// The aggregate: the large yellow sticky that accepts or rejects commands.
export class ReturnCase {
  private status: "none" | "requested" | "received" | "inspected" | "refunded" = "none";
  private condition: "resellable" | "damaged" | null = null;

  static fromHistory(events: readonly ReturnEvent[]): ReturnCase {
    const rc = new ReturnCase();
    for (const e of events) rc.apply(e);
    return rc;
  }

  handle(command: ReturnCommand, now: Date): ReturnEvent[] {
    switch (command.type) {
      case "RequestReturn": {
        if (this.status !== "none") throw new ReturnRejected("Return already exists");
        const ageDays = (now.getTime() - command.deliveredAt.getTime()) / DAY_MS;
        if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnRejected("Outside the return window");
        const { returnId, orderId, sku, reason } = command;
        return [{ type: "ReturnRequested", returnId, orderId, sku, reason, at: now }];
      }
      case "RecordInspection": {
        if (this.status !== "received") throw new ReturnRejected("Parcel has not arrived");
        return [{ type: "ItemInspected", returnId: command.returnId, condition: command.condition, at: now }];
      }
      case "IssueRefund": {
        if (this.status !== "inspected") throw new ReturnRejected("Item not inspected yet");
        if (this.condition !== "resellable") throw new ReturnRejected("Damaged items follow the liquidation path");
        return [{ type: "RefundIssued", returnId: command.returnId, amountCents: command.amountCents, at: now }];
      }
    }
  }

  apply(event: ReturnEvent): void {
    switch (event.type) {
      case "ReturnRequested":
        this.status = "requested";
        break;
      case "ReturnLabelIssued":
        break; // no state change needed for the rules above
      case "ParcelReceived":
        this.status = "received";
        break;
      case "ItemInspected":
        this.status = "inspected";
        this.condition = event.condition;
        break;
      case "RefundIssued":
        this.status = "refunded";
        break;
    }
  }
}
```

policies, बैंगनी stickies, events पर छोटी प्रतिक्रियाएँ बनती हैं। क्षतिग्रस्त वस्तुओं के बारे में hot spot कोड में एक दुर्घटना के बजाय एक स्पष्ट शाखा के रूप में दृश्यमान रहता है।

```typescript
interface OrderLines {
  paidPriceCents(orderId: string, sku: string): Promise<number>;
}

interface CommandBus {
  send(command: ReturnCommand): Promise<void>;
}

interface LiquidationQueue {
  enqueue(returnId: string): Promise<void>;
}

// Policy: "Whenever an item is inspected as resellable, refund the price paid."
export function refundOnResellableInspection(
  orders: OrderLines,
  commands: CommandBus,
  liquidation: LiquidationQueue,
  lookup: (returnId: string) => Promise<{ orderId: string; sku: string }>,
) {
  return async (event: ReturnEvent): Promise<void> => {
    if (event.type !== "ItemInspected") return;
    if (event.condition === "damaged") {
      await liquidation.enqueue(event.returnId); // resolved hot spot: damaged goes to liquidation
      return;
    }
    const { orderId, sku } = await lookup(event.returnId);
    const amountCents = await orders.paidPriceCents(orderId, sku);
    await commands.send({ type: "IssueRefund", returnId: event.returnId, amountCents });
  };
}

// Usage: replay the history of one return and handle a new command.
const history: ReturnEvent[] = [
  { type: "ReturnRequested", returnId: "R-301", orderId: "O-9912", sku: "JKT-M-NAVY", reason: "too small", at: new Date("2026-12-02") },
  { type: "ReturnLabelIssued", returnId: "R-301", trackingNumber: "1Z999AA10123456784", at: new Date("2026-12-02") },
  { type: "ParcelReceived", returnId: "R-301", warehouseId: "WH-DAL", at: new Date("2026-12-08") },
];
const returnCase = ReturnCase.fromHistory(history);
const newEvents = returnCase.handle({ type: "RecordInspection", returnId: "R-301", condition: "resellable" }, new Date());
console.log(newEvents.map((e) => e.type)); // ["ItemInspected"]
```

दो बातें ध्यान देने योग्य हैं। पहली, कोड में नाम वही हैं जिन पर warehouse और finance कर्मचारी कमरे में सहमत हुए, जो कार्यरत [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) है। दूसरी, यहाँ कुछ भी [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) की माँग नहीं करता। `fromHistory` method संयोग से events से state फिर से बनाता है, लेकिन आप `ReturnCase` को एक पंक्ति के रूप में संग्रहीत कर सकते हैं और events को एक outbox के ज़रिए प्रकाशित कर सकते हैं। Event Storming एक खोज तकनीक है; यह persistence निर्धारित नहीं करती।

## कब उपयोग करें

- एक ऐसे domain में एक नया उत्पाद या एक बड़ा rewrite शुरू करना जिसे टीम अभी नहीं समझती।
- एक प्रक्रिया कई विभागों को पार करती है और कोई इसका end to end स्वामी नहीं।
- आपको संदेह है कि आवश्यकताएँ समूहों के बीच असहमतियाँ छिपाती हैं।
- एक monolith को विभाजित करने से पहले आपको [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) सीमाएँ खोजनी हैं, या तय करना है कि कौन सा हिस्सा [कोर डोमेन](../कोर-डोमेन/) है।
- नए developers को एक जटिल domain में जल्दी onboard करना।
- एक event-driven सिस्टम डिज़ाइन करना, जहाँ events वैसे भी एकीकरण सतह हैं।
- एक आवर्ती परिचालन समस्या का अन्वेषण करना जहाँ हर कोई केवल अपना लक्षण देखता है।

## कब उपयोग न करें

- domain सरल, अच्छी तरह समझा, और अधिकतर CRUD है। एक छोटी बातचीत और कुछ [यूज़र स्टोरी](../यूज़र-स्टोरी/) पर्याप्त हैं।
- आप domain विशेषज्ञों को कमरे में नहीं ला सकते। व्यवसाय के बारे में अनुमान लगाते developers का एक workshop आत्मविश्वासी कल्पना पैदा करता है।
- लक्ष्य एक अकेली screen या API का एक विस्तृत विनिर्देश है। Event Storming प्रक्रियाएँ और सीमाएँ खोजता है; यह UI डिज़ाइन या interface अनुबंधों का स्थान नहीं लेता।
- संगठन दृश्यमान असहमति को दंडित करता है। hot spots छिपे रहेंगे, और दीवार आधिकारिक कहानी दर्शाएगी, वास्तविक नहीं।
- आपको सटीक, डेटा-भारी नियम (उदाहरण के लिए कर tables) चाहिए। यहाँ events पकड़ें, फिर नियम विवरणों के लिए उदाहरण-आधारित तकनीकें या decision tables उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| cross-team ज्ञान और संघर्षों को हफ़्तों के बजाय घंटों में सामने लाता है | एक ही समय पर सही लोग चाहिए, जिसकी व्यवस्था महँगी है |
| कम-तकनीकी संकेतन गैर-engineers को पूरी तरह भाग लेने देता है | गुणवत्ता सुविधा कौशल पर भारी रूप से निर्भर है |
| एक मॉडल देता है जो सीधे events, commands, और aggregates पर map होता है | दीवार एक snapshot है; पकड़ी और फिर से देखी न जाए तो पुरानी हो जाती है |
| bounded contexts और टीमों के लिए स्वाभाविक सीमाएँ प्रकट करता है | उन क्षेत्रों के बारे में पूर्णता का एक झूठा भाव बना सकता है जिन्हें कमरे में कोई नहीं जानता था |
| व्यवसाय और engineering के बीच साझा भाषा और भरोसा बनाता है | दूरस्थ sessions कुछ ऊर्जा खोते हैं और अधिक संरचना चाहते हैं |

केंद्रीय तनाव विस्तार और गहराई के बीच है। एक Big Picture session एक पूरी व्यावसायिक लाइन को कवर करता है और महत्वपूर्ण समस्याएँ खोजता है, लेकिन इससे डिज़ाइन करने के लिए बहुत मोटा रहता है। एक design-स्तरीय session कोड चलाने के लिए पर्याप्त सटीक है, लेकिन केवल एक प्रक्रिया के लिए, और आप इसे आसानी से व्यवसाय के एक ऐसे हिस्से पर ख़र्च कर सकते हैं जो मायने नहीं रखता। सामान्य समाधान उन्हें उसी क्रम में चलाना है: hot spots और core खोजने के लिए पहले व्यापक जाएँ, फिर केवल वहाँ गहरे जाएँ जहाँ व्यापक session ने दिखाया कि यह उचित है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कमरा तैयार करें।** केंद्र से कुर्सियाँ हटाएँ, एक लंबी दीवार साफ़ करें, और जितने आपको लगते हैं उससे अधिक sticky notes ख़रीदें। दूरस्थ sessions के लिए, एक निश्चित legend के साथ एक digital whiteboard स्थापित करें और पहले से उपकरण का अभ्यास करें।
- **प्रश्नों वाले लोगों और उत्तरों वाले लोगों को आमंत्रित करें।** domain विशेषज्ञ और सिस्टम बनाने वाले developers दोनों आवश्यक हैं; managers जो केवल एक स्थिति रिपोर्ट चाहते हैं नहीं।
- **events के लिए भूतकाल क्रियाएँ उपयोग करें।** “Payment Captured”, न कि “Capture Payment” या “Payment”। व्याकरण लोगों को तथ्यों के बारे में बात करने के लिए बाध्य करता है।
- **असहमति को दिखने दें।** दोहराए या परस्पर विरोधी events संकेत हैं, ग़लतियाँ नहीं। उन्हें hot spots के रूप में चिह्नित करें और बाद में चर्चा करें।
- **फ़ोटो लें और डिजिटाइज़ करें।** अंत में दीवार को पकड़ें, और मुख्य परिणामों (events, सीमाएँ, hot spots) को उन दस्तावेज़ों में बदलें जिन्हें टीम वास्तव में उपयोग करती है, जैसे एक [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/)।
- **developers को हावी न होने दें।** commands, aggregates, और read models बाद के दौरों के लिए हैं। एक Big Picture session में वे खोज से ध्यान भटकाते हैं।
- **दोहराएँ।** कुछ हफ़्तों बाद, कुछ निर्माण के बाद, एक दूसरा session आमतौर पर वह खोजता है जो पहला चूक गया।

## संबंधित पैटर्न

- [डोमेन इवेंट](../डोमेन-इवेंट/): workshop का निर्माण खंड, और अक्सर परिणामी कोड का भी।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): workshop के निर्णायक events और भाषा बदलाव सुझाते हैं कि संदर्भ सीमाएँ कहाँ हैं।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): वह शब्दावली जिस पर समूह दीवार पर सहमत होता है।
- [एग्रीगेट](../एग्रीगेट/): design-स्तरीय sessions में पहचानी संगति सीमा।
- [कोर डोमेन](../कोर-डोमेन/): Big Picture sessions यह प्रकट करने में मदद करते हैं कि व्यवसाय का कौन सा हिस्सा सबसे अधिक निवेश का पात्र है।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): एक स्वाभाविक अनुवर्ती artifact जो पाए गए संदर्भों के बीच संबंध दर्ज करता है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): एक persistence पैटर्न जो events संग्रहीत करता है; यह Event Storming के साथ अच्छी तरह जुड़ता है लेकिन इससे स्वतंत्र है।
- [यूज़र स्टोरी](../यूज़र-स्टोरी/): योजना के लिए मूल्य के अलग-अलग टुकड़ों का वर्णन करती है; Event Storming उस पूरे प्रवाह का वर्णन करता है जिसमें वे फिट होते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Alberto Brandolini, *Introducing EventStorming*, Leanpub, 2015 से क्रमिक रूप से प्रकाशित। <https://leanpub.com/introducing_eventstorming>
- Alberto Brandolini, “Introducing Event Storming”, Ziobrando's Lair (blog), नवंबर 2013। तकनीक का पहला सार्वजनिक वर्णन। <https://ziobrando.blogspot.com/2013/11/introducing-event-storming.html>
- EventStorming आधिकारिक साइट। <https://www.eventstorming.com/>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016, अध्याय 7, “Acceleration and Management Tools”। <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, अध्याय 12, “EventStorming”। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew, “EventStorming Glossary and Cheat Sheet”, GitHub। <https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Wikipedia, “Event storming”। <https://en.wikipedia.org/wiki/Event_storming>
