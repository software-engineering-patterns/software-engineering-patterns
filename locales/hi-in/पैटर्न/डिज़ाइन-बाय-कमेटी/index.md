---
title: डिज़ाइन बाय कमेटी
slug: डिज़ाइन-बाय-कमेटी
category: anti-patterns
kind: anti-pattern
summary: एक डिज़ाइन एक बड़े समूह द्वारा आकार दिया जाता है जिसका कोई एकल स्वामी नहीं, इसलिए यह हर सदस्य की इच्छाओं को सोख लेता है, वैचारिक अखंडता खो देता है, और जटिल, असंगत, और देर से समाप्त होता है।
aliases:
  - समिति द्वारा डिज़ाइन
  - बहुत सारे रसोइये
  - ऊँट डिज़ाइन
  - Design by Committee
  - Too many cooks
  - Camel design
tags:
  - architecture
  - decision-making
  - governance
  - api-design
related:
  - आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया
  - एनालिसिस-पैरालिसिस
  - बाइकशेडिंग
  - सेकंड-सिस्टम-इफ़ेक्ट
  - गोल्ड-प्लेटिंग
  - कॉनवे-का-नियम
---
# डिज़ाइन बाय कमेटी

## सारांश

[Design by committee](https://en.wikipedia.org/wiki/Design_by_committee) वह है जो तब होता है जब एक बड़ा समूह मिलकर कुछ डिज़ाइन करता है और किसी के पास ना कहने का अधिकार नहीं। हर प्रतिभागी आवश्यकताएँ लाता है, और सहमति तक पहुँचने का सबसे सस्ता तरीका उन सभी को शामिल करना है। परिणाम एक डिज़ाइन है जो जटिल, आंतरिक रूप से असंगत, और ऐसे विकल्पों से भरा है जो users की सेवा के बजाय किसी को ख़ुश रखने के लिए मौजूद हैं। यह देर से भी होता है, क्योंकि हर बैठक पिछली बैठक में लिए निर्णयों को फिर से खोलती है।

पुराना चुटकुला कहता है कि ऊँट एक समिति द्वारा डिज़ाइन किया गया घोड़ा है। ऊँटों के प्रति अनुचित, लेकिन समितियों के बारे में सटीक। Brown, Malveau, McCormick, और Mowbray इसे *AntiPatterns* (1998) में एक architecture anti-pattern के रूप में शामिल करते हैं, ऐसे डिज़ाइनों और मानकों का वर्णन करते हुए जो इतने अतिभारित और उत्पन्न करने में इतने धीमे हैं कि उन्हें लागू करना और उपयोग करना कठिन है।

## अन्य नाम

रोज़मर्रा की बोलचाल में “बहुत सारे रसोइये” (too many cooks) और “ऊँट डिज़ाइन” (camel design)। मानक कार्य के अपने चुटकुले हैं उन विनिर्देशों के बारे में जिनमें हर vendor की पसंदीदा feature है। अंतर्निहित विफलता उसका नुकसान है जिसे Fred Brooks, *The Mythical Man-Month* में, वैचारिक अखंडता कहते हैं: एक डिज़ाइन जो विचारों के एक सुसंगत समूह को प्रतिबिंबित करता है, भले ही इसका मतलब कुछ अच्छे विचारों को छोड़ना हो।

इसे संबंधित प्रविष्टियों से अलग करें। [बाइकशेडिंग](../बाइकशेडिंग/) एक समिति का अपना समय उन तुच्छ बातों पर लगाना है जिन्हें वह आसानी से समझ सकती है; design by committee समिति का आउटपुट असंगत होना है। [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/) एक टीम का ऐसी features जोड़ना है जो किसी ने नहीं माँगीं; design by committee प्राथमिकता के बिना वे features जोड़ना है जो *सबने* माँगीं। [सेकंड-सिस्टम इफ़ेक्ट](../सेकंड-सिस्टम-इफ़ेक्ट/) एक पहली सफलता के बाद एक designer का अति-आत्मविश्वास है; समिति संस्करण को किसी अति-आत्मविश्वास की ज़रूरत नहीं, केवल मना करने में असमर्थता की। [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/) अक्सर उसी समूह गतिशीलता का समय-सारणी लक्षण है।

## लक्षण

- **हर चीज़ के लिए विकल्प।** configuration flags, modes, और वैकल्पिक fields गुणा होते हैं। कई इसलिए मौजूद हैं क्योंकि एक हितधारक ने ज़ोर दिया, और कुछ एक-दूसरे का खंडन करते हैं।
- **असंगत शैली।** API या product के अलग भाग अलग परिपाटियों का पालन करते हैं, क्योंकि हर एक एक अलग गुट द्वारा डिज़ाइन किया गया। त्रुटियाँ एक जगह codes हैं और दूसरी में exceptions; तिथियाँ यहाँ strings हैं और वहाँ epochs।
- **कोई पूरे को समझा नहीं सकता।** पूछें कि एक feature क्यों मौजूद है और उत्तर एक व्यक्ति का नाम या एक बैठक की तिथि है, एक user ज़रूरत नहीं।
- **बैठकें जो तय प्रश्न फिर से खोलती हैं।** जब एक नया सदस्य जुड़ता है या एक अनुपस्थित सदस्य लौटता है तो निर्णयों पर फिर से बहस होती है, क्योंकि कोई निर्णय record और कोई निर्णयकर्ता मौजूद नहीं।
- **“सबको ख़ुश करो” समझौते।** दो असंगत प्रस्ताव दोनों अपनाए जाते हैं, उनके बीच एक switch के साथ।
- **बड़ी उपस्थिति, कम योगदानकर्ता।** पंद्रह लोगों वाली बैठकें जहाँ तीन बोलते हैं और बाक़ी हितों का प्रतिनिधित्व करते हैं। Brown और अन्य ख़राब ढंग से चलाई बैठकों की ओर इशारा करते हैं, बिना agenda और निर्णय तक पहुँचने के बिना स्पष्ट तरीके के, समस्या के एक बड़े हिस्से के रूप में।
- **लागू करने के लिए बहुत बड़े विनिर्देश।** implementations अलग उपसमूहों का समर्थन करते हैं, इसलिए interoperability, मानक का उद्देश्य, प्रभावित होती है।

## कारण

- **कोई नामित डिज़ाइन स्वामी नहीं।** ज़िम्मेदारी साझा है, इसलिए अधिकार साझा है, और कोई अकेला व्यक्ति दायरा नहीं काट सकता।
- **राजनीति।** हर समूह को परिणाम को प्रभावित करते देखा जाना चाहिए। उनकी feature शामिल करना उनसे एक बहस जीतने से सस्ता है।
- **निर्णय नियम के रूप में सहमति।** जब सर्वसम्मत सहमति आवश्यक है, तो उस तक पहुँचने का एकमात्र तरीका सबके प्रस्ताव स्वीकार करना है। [IETF](https://en.wikipedia.org/wiki/Internet_Engineering_Task_Force) इसे सीधे [rough consensus](https://en.wikipedia.org/wiki/Rough_consensus) से संबोधित करता है, जहाँ आपत्तियों को संबोधित करना होगा लेकिन हर पसंद को संतुष्ट करना ज़रूरी नहीं।
- **बहिष्कार का डर।** एक हितधारक को एक डिज़ाइन समीक्षा से बाहर रखना जोखिम भरा लगता है, इसलिए हर समीक्षा में सब शामिल होते हैं, और समूह बढ़ता है।
- **अस्पष्ट प्राथमिकताएँ।** लक्ष्यों की एक सहमत रैंकिंग के बिना, एक अनुरोध अस्वीकार करने का कोई सैद्धांतिक तरीका नहीं।
- **संगठनात्मक संरचना।** [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) के अनुसार, विभागों की एक समिति द्वारा उत्पन्न एक डिज़ाइन विभागों को प्रतिबिंबित करता है: प्रति गुट एक module, समझौते से जुड़ा।
- **ख़राब संचालन।** बिना agenda, बिना समय-रक्षक, और बिना record वाली बैठकें खुली-अंत चर्चाओं में बदल जाती हैं।

## परिणाम

- **उद्देश्य के बिना जटिलता।** users ऐसे विकल्पों का सामना करते हैं जिन्हें वे नहीं समझते, और implementers ऐसे संयोजनों का समर्थन करते हैं जिनका किसी ने परीक्षण नहीं किया।
- **खोई वैचारिक अखंडता।** Brooks तर्क देते हैं कि वैचारिक अखंडता एक सिस्टम डिज़ाइन का सबसे महत्वपूर्ण गुण है, क्योंकि यह वह है जो users और maintainers को अपरिचित भागों के व्यवहार की भविष्यवाणी करने देता है। समिति डिज़ाइनों में इसकी कमी है।
- **देर से delivery।** हर निर्णय को एक बैठक चाहिए, और हर बैठक को एक कोरम चाहिए।
- **बाद में कमज़ोर स्वामित्व।** जब कुछ ग़लत होता है, सबने योगदान दिया, इसलिए कोई ज़िम्मेदार नहीं।
- **ज़िम्मेदारी का प्रसार।** बड़े समूहों में, व्यक्ति मानते हैं कि कोई और समस्या उठाएगा, एक सामाजिक प्रभाव जिसे [diffusion of responsibility](https://en.wikipedia.org/wiki/Diffusion_of_responsibility) कहा जाता है। वास्तविक दोष समीक्षा पास करते हैं क्योंकि हर सदस्य ने दूसरों पर भरोसा किया।
- **implementation बहाव।** विनिर्देश इतना बड़ा है कि टीमें उन भागों को लागू करती हैं जिनकी उन्हें ज़रूरत है और बाक़ी को अनदेखा करती हैं, जो वास्तविक बोलियाँ बनाता है।

## उदाहरण

चार टीमों (mobile, web, marketing, और compliance) ने संयुक्त रूप से एक कंपनी-व्यापी notification सर्विस के लिए अनुरोध type डिज़ाइन किया। हर टीम ने अपनी features डलवाईं।

```typescript
export interface SendNotificationRequest {
  userId?: string;
  userIds?: string[];                  // web wanted batching
  segmentQuery?: string;               // marketing wanted segments
  channel?: "email" | "sms" | "push" | "in_app";
  channels?: ("email" | "sms" | "push" | "in_app")[]; // mobile wanted multi-channel
  fallbackChannel?: "email" | "sms";
  template?: string;
  templateId?: number;                 // legacy marketing templates use numbers
  body?: string;
  html?: string;
  markdown?: string;
  priority?: 1 | 2 | 3 | "high" | "normal" | "low";
  sendAt?: string;                     // ISO 8601 date string
  sendAtEpochMs?: number;              // mobile prefers epoch
  respectQuietHours?: boolean;
  ignoreQuietHours?: boolean;          // compliance asked for an override
  trackOpens?: boolean;
  disableTracking?: boolean;           // compliance again
  dedupeWindowSeconds?: number;
  dedupeKey?: string;
  legacyMode?: boolean;                // nobody remembers why
  metadata?: Record<string, unknown>;
}

// The service must now resolve every contradiction at run time.
export function validate(req: SendNotificationRequest): string[] {
  const errors: string[] = [];
  const targets = [req.userId, req.userIds, req.segmentQuery].filter((t) => t !== undefined);
  if (targets.length !== 1) errors.push("Exactly one of userId, userIds, segmentQuery is required");
  if (req.channel && req.channels) errors.push("Use channel or channels, not both");
  if (req.sendAt && req.sendAtEpochMs !== undefined) errors.push("Use sendAt or sendAtEpochMs, not both");
  if (req.respectQuietHours && req.ignoreQuietHours) errors.push("Quiet hours flags conflict");
  if (req.trackOpens && req.disableTracking) errors.push("Tracking flags conflict");
  if ([req.template, req.templateId, req.body, req.html, req.markdown].filter((c) => c !== undefined).length !== 1) {
    errors.push("Exactly one content field is required");
  }
  return errors;
}
```

हर field का एक प्रायोजक है। साथ मिलकर वे एक type बनाते हैं जो अमान्य संयोजनों की एक चौंकाने वाली संख्या स्वीकार करता है, जिसे सर्विस को run time पर उन त्रुटियों के साथ अस्वीकार करना होता है जिन्हें callers केवल production में देखते हैं। एक प्राथमिकता व्यक्त करने के तीन तरीके, एक समय व्यक्त करने के दो तरीके, दो flags जो उलटे एक ही चीज़ का मतलब रखते हैं, और `legacyMode`, जिसका अर्थ किसी को याद नहीं। हर टीम एक अलग उपसमूह का उपयोग करती है, इसलिए सर्विस के पास प्रभावी रूप से हमेशा के लिए समर्थन करने के लिए चार बोलियाँ हैं।

## रीफ़ैक्टर किया गया समाधान

इलाज लोगों से इनपुट माँगना बंद करना नहीं है। यह *इनपुट* को *निर्णय* से अलग करना है: व्यापक रूप से आवश्यकताएँ इकट्ठा करें, फिर एक व्यक्ति, या एक बहुत छोटे समूह, को एक सुसंगत डिज़ाइन आकार देने का अधिकार और ज़िम्मेदारी दें। Brooks ठीक यही अनुशंसा करते हैं: एक मुख्य architect जो डिज़ाइन की वैचारिक अखंडता रखता है और ना कहने के लिए स्वतंत्र है। Brown और अन्य स्पष्ट भूमिकाओं और एक स्पष्ट निर्णय प्रक्रिया के साथ अच्छी तरह चलाई बैठकों पर ज़ोर देते हैं।

ठोस रूप से:

- **एक स्वामी नामित करें।** एक व्यक्ति सबको सुनने के बाद तय करता है। अन्य सलाह देते हैं। [आर्किटेक्ट भी इम्प्लीमेंट करता है](../आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है/) pattern उस व्यक्ति को उनके निर्णयों की लागत से जुड़ा रखता है।
- **इसे लिखें और टिप्पणी आमंत्रित करें।** एक [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/) हर हितधारक को लिखित रूप में एक आवाज़ देता है, एक समय-सीमा के साथ, और स्वामी दर्ज करता है कि हर आपत्ति को कैसे संभाला गया।
- **निर्णय दर्ज करें।** एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) नाम देता है कि किसने तय किया, किन विकल्पों पर विचार किया, और क्यों, ताकि तय प्रश्न तय रहें।
- **डिज़ाइन करने से पहले लक्ष्यों को रैंक करें।** सहमत हों कि डिज़ाइन किसके लिए अनुकूलित करता है। एक अनुरोध जो एक शीर्ष लक्ष्य की सेवा नहीं करता सिद्धांत पर अस्वीकार किया जा सकता है, राजनीति पर नहीं।
- **कमरा छोटा रखें।** दो या तीन designers एक सुसंगत विचार रख सकते हैं; पंद्रह नहीं।
- **समावेश के बजाय विस्तार के लिए डिज़ाइन करें।** अल्पसंख्यक ज़रूरतों को core में एक flag के बजाय एक अच्छी तरह परिभाषित extension point दें।

यहाँ एक स्वामी द्वारा इसे फिर से बनाने के बाद notification अनुरोध है, run time पर विरोधाभासों की जाँच के बजाय उन्हें बाहर करने के लिए types का उपयोग करते हुए।

```typescript
type Channel = "email" | "sms" | "push" | "in_app";

export type Audience =
  | { kind: "user"; userId: string }
  | { kind: "users"; userIds: readonly string[] }
  | { kind: "segment"; segmentId: string };

export type Content =
  | { kind: "template"; templateId: string; variables: Readonly<Record<string, string>> }
  | { kind: "text"; subject?: string; body: string };

export interface Delivery {
  channels: readonly [Channel, ...Channel[]];   // tried in order; first success wins
  sendAt?: Date;
  urgency: "normal" | "urgent";                 // urgent bypasses quiet hours; audited
}

export interface SendNotification {
  audience: Audience;
  content: Content;
  delivery: Delivery;
  idempotencyKey: string;
  tracking: "default" | "none";
}

// Team-specific needs go through a narrow, owned extension point.
export interface NotificationExtension {
  name: string;
  beforeSend?(req: SendNotification): SendNotification | Promise<SendNotification>;
}

export class NotificationService {
  constructor(private readonly extensions: readonly NotificationExtension[] = []) {}

  async send(req: SendNotification): Promise<{ accepted: true; key: string }> {
    let current = req;
    for (const ext of this.extensions) {
      current = (await ext.beforeSend?.(current)) ?? current;
    }
    // ...resolve audience, render content, enqueue per channel...
    return { accepted: true, key: current.idempotencyKey };
  }
}

// Usage: compliance's rule is an extension, not two contradictory flags.
const complianceTracking: NotificationExtension = {
  name: "segment-tracking-policy",
  beforeSend: (req) => (req.audience.kind === "segment" ? { ...req, tracking: "none" } : req),
};

const notifications = new NotificationService([complianceTracking]);
await notifications.send({
  audience: { kind: "user", userId: "usr_2231" },
  content: { kind: "template", templateId: "order-shipped", variables: { orderId: "ORD-9912" } },
  delivery: { channels: ["push", "email"], urgency: "normal" },
  idempotencyKey: "order-shipped:ORD-9912",
  tracking: "default",
});
```

हर टीम की वास्तविक ज़रूरत अभी भी पूरी होती है। mobile को एक क्रमित fallback सूची के रूप में कई channels मिलते हैं। web को `users` के ज़रिए batches मिलते हैं। marketing को एक free-form query string के बजाय पहचानकर्ता द्वारा segments मिलते हैं। compliance का नियम एक स्वामित्व वाले extension में रहता है। जो चला गया वह एक ही चीज़ को दो बार व्यक्त करने का हर तरीका है, और हर विरोधाभास जिसे पकड़ने के लिए पुराना `validate` function मौजूद था। स्वामी के निर्णय, `legacyMode` और संख्यात्मक प्राथमिकताएँ हटाने सहित, तर्क के साथ एक निर्णय record में जाते हैं, ताकि बहस अगली तिमाही फिर से शुरू न हो।

## कब उपयोग करें

व्यापक, समिति-शैली भागीदारी सही चुनाव है जब वैधता और कवरेज सुंदरता से अधिक मायने रखते हैं:

- **प्रतिस्पर्धी कार्यान्वयनकर्ताओं वाले उद्योग मानक।** एक मानक जिसे एक वेंडर ने अकेले डिज़ाइन किया शायद कभी अपनाया न जाए। तब भी, रफ़ कंसेंसस जैसी प्रक्रियाएँ और वास्तविक अधिकार वाले संपादक समिति को डिज़ाइनर बनने से रोकते हैं।
- **कई समूहों को बाँधने वाली नीतियाँ।** सुरक्षा नीतियाँ, डेटा प्रतिधारण नियम, और कोडिंग मानकों को उन लोगों की सहमति चाहिए जिन्हें उनका पालन करना है।
- **समीक्षाएँ, डिज़ाइन नहीं।** एक समिति एक प्रस्ताव में दोष खोजने में अच्छी है। एक समिति को समीक्षा करने दें; एक स्वामी को डिज़ाइन करने दें।
- **बिना स्वाभाविक स्वामी के क्रॉस-कटिंग निर्णय,** जैसे एक कंपनी-व्यापी पहचानकर्ता फ़ॉर्मैट, जहाँ असंगति की लागत समझौते की लागत से अधिक है।

## कब उपयोग न करें

- **product और API डिज़ाइन।** users असंगति को सीधे महसूस करते हैं। व्यापक परामर्श के साथ एक स्वामी बेहतर परिणाम देता है।
- **एक अकेले सिस्टम का architecture।** वैचारिक अखंडता हर पसंद के कवरेज से अधिक मायने रखती है।
- **जब निर्णय फिर से खुलते रहते हैं।** वह एक निर्णयकर्ता की अनुपस्थिति का संकेत है; एक और बैठक करने के बजाय एक नियुक्त करें।
- **जब समूह बड़ा है।** मुट्ठी भर लोगों से आगे, डिज़ाइन चर्चाएँ मोलभाव में बदल जाती हैं।
- **समय-महत्वपूर्ण निर्णय।** समितियाँ निर्माण से धीमी हैं।

## संबंधित पैटर्न

- [आर्किटेक्ट भी इम्प्लीमेंट करता है](../आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है/): डिज़ाइन स्वामी को उनके चुनावों के परिणामों के क़रीब रखता है।
- [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/): कई लोगों से संरचित, लिखित इनपुट, एक अकेले निर्णयकर्ता के साथ।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): निर्णयों और निर्णयकर्ताओं को स्पष्ट बनाता है, ताकि वे लिए हुए रहें।
- [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/): समय-सारणी परिणाम जब एक समिति अभिसरित नहीं हो सकती।
- [बाइकशेडिंग](../बाइकशेडिंग/): समिति का ध्यान तुच्छ बातों की ओर बहना।
- [सेकंड-सिस्टम इफ़ेक्ट](../सेकंड-सिस्टम-इफ़ेक्ट/): उसी अतिभारित डिज़ाइन का एक अलग मार्ग।
- [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/): बिना माँगी features जोड़ना, जहाँ समिति हर माँगी गई जोड़ती है।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): क्यों समिति डिज़ाइन समिति की संरचना को प्रतिबिंबित करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। मूल Design by Committee प्रविष्टि।
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, वर्षगाँठ संस्करण, Addison-Wesley, 1995। अभिजात वर्ग, लोकतंत्र, और सिस्टम डिज़ाइन पर, और वैचारिक अखंडता पर अध्याय।
- Frederick P. Brooks Jr., *The Design of Design: Essays from a Computer Scientist*, Addison-Wesley, 2010। एक मुख्य designer के पक्ष में तर्क देता है और डिज़ाइन में सहयोग पर चर्चा करता है।
- Pete Resnick, RFC 7282, “On Consensus and Humming in the IETF”, 2014। <https://www.rfc-editor.org/rfc/rfc7282>
- Michael Nygard, “Documenting Architecture Decisions”, Cognitect, 2011। <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Martin Fowler, “Who Needs an Architect?”, *IEEE Software*, 2003। <https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Martin Fowler, “ConwaysLaw”, martinfowler.com। <https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia, “Design by committee”। <https://en.wikipedia.org/wiki/Design_by_committee>
- Wikipedia, “Law of triviality”। <https://en.wikipedia.org/wiki/Law_of_triviality>
