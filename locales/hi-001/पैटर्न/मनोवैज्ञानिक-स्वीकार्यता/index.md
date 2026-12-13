---
title: मनोवैज्ञानिक स्वीकार्यता
slug: मनोवैज्ञानिक-स्वीकार्यता
category: security
kind: pattern
summary: सुरक्षा तंत्रों को ऐसे डिज़ाइन करें कि सुरक्षित पथ आसान, स्वाभाविक हो और उससे मेल खाए जैसे लोग पहले से सोचते हैं कि वे क्या सुरक्षित करना चाहते हैं।
aliases:
  - मनोवैज्ञानिक स्वीकार्यता
  - साइकोलॉजिकल एक्सेप्टेबिलिटी
  - उपयोग योग्य सुरक्षा
  - Psychological Acceptability
  - Usable security
  - Ease of safe use
tags:
  - saltzer-schroeder
  - usability
  - human-factors
  - ux
related:
  - डिफ़ॉल्ट-रूप-से-सुरक्षित
  - फ़ेल-सेफ़-डिफ़ॉल्ट
  - मल्टी-फ़ैक्टर-ऑथेंटिकेशन
  - सिंगल-साइन-ऑन
  - तंत्र-की-मितव्ययिता
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - विशेषाधिकार-का-पृथक्करण
---
# मनोवैज्ञानिक स्वीकार्यता

## सारांश

Psychological acceptability कहता है कि एक सुरक्षा तंत्र केवल तब काम करता है जब लोग इसे सही ढंग से, नियमित रूप से, और बिना वीरतापूर्ण प्रयास के उपयोग करें। interface को ऐसे डिज़ाइन करें कि सुरक्षित विकल्प आसान हो, नियंत्रणों को उन शब्दों में व्यक्त करें जिनमें लोग पहले से सोचते हैं, और घर्षण केवल वहाँ ख़र्च करें जहाँ जोखिम उसे उचित ठहराए। एक तंत्र जिसके इर्द-गिर्द उपयोगकर्ता रास्ता बना लेते हैं कोई सुरक्षा नहीं देता, चाहे काग़ज़ पर कितना भी मज़बूत दिखे।

## अन्य नाम

उपयोग योग्य सुरक्षा (Usable security), सुरक्षित उपयोग की सरलता (ease of safe use)। इस सिद्धांत से उगे शोध क्षेत्र को [usable security](https://en.wikipedia.org/wiki/Usable_security) कहा जाता है।

## उद्देश्य

सुरक्षा तंत्र को उन लोगों में फिट करें जो इसका उपयोग करते हैं, ताकि सही उपयोग सबसे कम प्रतिरोध का पथ हो और भ्रम या थकान से होने वाली ग़लतियाँ दुर्लभ हो जाएँ।

## समस्या

Saltzer और Schroeder ने 1975 में सिद्धांत कहा: “यह आवश्यक है कि मानव interface उपयोग में आसानी के लिए डिज़ाइन किया जाए, ताकि उपयोगकर्ता नियमित रूप से और स्वचालित रूप से सुरक्षा तंत्रों को सही ढंग से लागू करें।” उन्होंने एक दूसरा, अक्सर भुलाया बिंदु जोड़ा: “जिस हद तक उपयोगकर्ता की अपने सुरक्षा लक्ष्यों की मानसिक छवि उन तंत्रों से मेल खाती है जिनका उसे उपयोग करना है, ग़लतियाँ न्यूनतम होंगी।”

एक कंपनी के आंतरिक wiki में एक दस्तावेज़-साझाकरण सुविधा पर विचार करें। engineers ने वास्तविक access-control मॉडल सीधे उजागर किया: एक principal field और `read`, `write`, `comment`, `share`, और `inherit` के लिए checkboxes वाला एक dialog, साथ में दूसरे tab पर एक अलग “public link” toggle। एक product manager तीन सहकर्मियों को एक त्रैमासिक पूर्वानुमान पर टिप्पणी करने देना चाहता है। वे निश्चित नहीं कि क्या `comment` में `read` निहित है, इसलिए वे सब कुछ tick कर देते हैं। शुक्रवार रात एक “इसे खोल नहीं पा रहा” email से बचने के लिए, वे public link भी चालू कर देते हैं। पूर्वानुमान अब link देखने वाले किसी के भी द्वारा संपादन योग्य और फिर से साझा करने योग्य है, जो एक vendor के support ticket में चिपका दिया जाता है।

इस कहानी में कोई सामान्य अर्थ में लापरवाह नहीं था। तंत्र ने लोगों से “इन तीन लोगों को टिप्पणी करने दो” को एक ऐसी विनिर्देश भाषा में अनुवाद करने को कहा जो उनके लक्ष्य से मेल नहीं खाती थी, और प्रतिबंधात्मक दिशा में थोड़ा ग़लत होने की लागत (एक नाराज़ सहकर्मी) अनुमतिपूर्ण दिशा में ग़लत होने की लागत (एक अदृश्य उजागर होना) से बड़ी लगी। Saltzer और Schroeder ने ठीक यही भविष्यवाणी की: “अगर उसे अपनी सुरक्षा ज़रूरतों की छवि को एक मौलिक रूप से अलग विनिर्देश भाषा में अनुवाद करना पड़े, तो वह त्रुटियाँ करेगा।”

## संदर्भ और प्रभावी कारक

- **लोगों के सुरक्षा के अलावा लक्ष्य हैं।** वे अपना काम पूरा करना चाहते हैं। काम रोकने वाली सुरक्षा दरकिनार की जाती है: sticky notes पर passwords, साझा खाते, निष्क्रिय चेतावनियाँ।
- **उपयोगकर्ता मानसिक मॉडलों पर कार्य करते हैं, तंत्रों पर नहीं।** लोग “मेरी टीम”, “यह दस्तावेज़”, और “एक सप्ताह के लिए” के संदर्भ में सोचते हैं, principals, अनुमति bits, और विरासत में नहीं।
- **घर्षण एक बजट है।** हर prompt, चेतावनी, और पुष्टि ध्यान ख़र्च करती है। इसे हर जगह ख़र्च करें और यह समाप्त हो जाता है, जो software पर लागू [alarm fatigue](https://en.wikipedia.org/wiki/Alarm_fatigue) है।
- **त्रुटियाँ धारणा में असममित हैं।** एक बहुत प्रतिबंधात्मक setting आज एक दृश्यमान शिकायत पैदा करती है; एक बहुत अनुमतिपूर्ण एक अदृश्य जोखिम पैदा करती है जो शायद कभी सामने न आए।
- **विशेषज्ञ नियंत्रण अभी भी मायने रखते हैं।** administrators को सटीक, audit योग्य settings चाहिए। उन्हें पूरी तरह छिपाना सिस्टम को उसे चलाने वाले लोगों के लिए कम सुरक्षित बनाता है।
- **शक्ति और उपयोगिता संरेखित हो सकती हैं।** passkeys passwords से अधिक मज़बूत और आसान दोनों हैं; trade-off हमेशा एक सौदा नहीं।

## समाधान

मनुष्य को सुरक्षा सिस्टम का हिस्सा मानें और उनके लिए डिज़ाइन करें। चार कदम अधिकांश काम करते हैं।

1. **इरादों को मॉडल करें, तंत्रों को नहीं।** उपयोगकर्ता की शब्दावली में विकल्प दें (“Acme के लोग देख सकते हैं”) और उन्हें अंतर्निहित access-control प्रविष्टियों में ऐसे कोड में अनुवाद करें जिसकी आप समीक्षा और परीक्षण कर सकें।
2. **सुरक्षित पथ को डिफ़ॉल्ट और सबसे छोटा बनाएँ।** सबसे कम clicks एक सुरक्षित परिणाम की ओर ले जाने चाहिए। जोखिम भरे विकल्प मौजूद हैं, लेकिन वे जान-बूझकर क्रिया लेते हैं। यह [डिफ़ॉल्ट रूप से सुरक्षित](../डिफ़ॉल्ट-रूप-से-सुरक्षित/) से अतिव्याप्त है, जो ship किए configuration के बारे में है; psychological acceptability उसके बाद की हर अंतःक्रिया के बारे में है।
3. **परिणामों को होने से पहले सादी भाषा में दिखाएँ।** एक-वाक्य पूर्वावलोकन (“link वाला कोई भी इसे तब तक संपादित कर सकता है जब तक आप इसे बंद न करें”) किसी भी संख्या में checkboxes से अधिक त्रुटियाँ पकड़ता है।
4. **घर्षण को जोखिम के अनुसार मापें।** कम-जोखिम क्रियाओं के लिए कोई prompt नहीं, मध्यम के लिए एक पुष्टि, और ख़तरनाक और पलटने में कठिन क्रियाओं के लिए एक जान-बूझकर कदम (एक नाम फिर से टाइप करना, एक ताज़ा दूसरा कारक)।

प्रतिभागी हैं:

- **उपयोगकर्ता**: एक लक्ष्य और जो वे सुरक्षित करना चाहते हैं उसके मानसिक मॉडल वाला एक व्यक्ति।
- **इरादा मॉडल**: interface द्वारा दी गई शब्दावली, उपयोगकर्ता के मानसिक मॉडल से मेल खाने के लिए चुनी।
- **अनुवादक**: कोड जो एक इरादे को सटीक तंत्र (access-control प्रविष्टियाँ, token scopes, firewall नियम) पर map करता है।
- **परिणाम पूर्वावलोकन**: उसी इरादे से उत्पन्न एक सादी-भाषा वर्णन, ताकि उपयोगकर्ता जो पढ़ते हैं वही सिस्टम करता है।
- **घर्षण policy**: तय करती है कि एक क्रिया को उसके जोखिम से कितनी पुष्टि चाहिए।

## संरचना

```mermaid
flowchart LR
    U[User goal] --> I[Intent model]
    I --> P[Consequence preview]
    I --> F[Friction policy]
    F -->|none, confirm, or retype| C[Commit]
    P --> U
    C --> T[Translator]
    T --> A[(Access-control entries)]
```

उपयोगकर्ता इरादा मॉडल के ज़रिए एक लक्ष्य व्यक्त करता है। सिस्टम उस इरादे से निकला एक पूर्वावलोकन दिखाता है और जोखिम के अनुपात में पुष्टि माँगता है। केवल तब अनुवादक निम्न-स्तरीय access-control प्रविष्टियाँ बनाता है। क्योंकि पूर्वावलोकन और अनुवाद एक ही इरादा object से आते हैं, उपयोगकर्ता जो वाक्य पढ़ता है वह सिस्टम द्वारा लागू से भटक नहीं सकता।

## उदाहरण

यह साझाकरण सर्विस अनुमति-bit dialog को इरादों से बदलती है। पूर्वावलोकन वाक्य, घर्षण स्तर, और access-control सूची सभी एक मान से निकलते हैं।

```typescript
type Audience =
  | { kind: "people"; emails: readonly string[] }
  | { kind: "organization"; domain: string }
  | { kind: "anyone-with-link" };

type Access = "view" | "comment" | "edit";
type Sensitivity = "public" | "internal" | "confidential";

export interface ShareIntent {
  documentId: string;
  documentTitle: string;
  audience: Audience;
  access: Access;
  expiresInDays: number | null;
}

type Permission = "read" | "comment" | "write";

interface AclEntry {
  principal: string;
  permissions: readonly Permission[];
  expiresAt: Date | null;
}

const PERMISSIONS: Record<Access, readonly Permission[]> = {
  view: ["read"],
  comment: ["read", "comment"],
  edit: ["read", "comment", "write"],
};

const ACCESS_VERB: Record<Access, string> = { view: "view", comment: "view and comment on", edit: "edit" };

export function toAcl(intent: ShareIntent, now: Date): AclEntry[] {
  const expiresAt = intent.expiresInDays === null ? null : new Date(now.getTime() + intent.expiresInDays * 86_400_000);
  const permissions = PERMISSIONS[intent.access]; // never grants "share": re-sharing is an owner decision
  switch (intent.audience.kind) {
    case "people":
      return intent.audience.emails.map((email) => ({ principal: `user:${email.toLowerCase()}`, permissions, expiresAt }));
    case "organization":
      return [{ principal: `domain:${intent.audience.domain}`, permissions, expiresAt }];
    case "anyone-with-link":
      return [{ principal: "link:bearer", permissions, expiresAt }];
  }
}

export function describe(intent: ShareIntent, now: Date): string {
  const who =
    intent.audience.kind === "people"
      ? intent.audience.emails.length === 1
        ? intent.audience.emails[0]
        : `${intent.audience.emails.length} people you named`
      : intent.audience.kind === "organization"
        ? `Anyone signed in with an @${intent.audience.domain} account`
        : "Anyone who has the link, including people outside your company,";
  const until =
    intent.expiresInDays === null
      ? "until you turn it off"
      : `until ${new Date(now.getTime() + intent.expiresInDays * 86_400_000).toDateString()}`;
  return `${who} can ${ACCESS_VERB[intent.access]} "${intent.documentTitle}" ${until}.`;
}

export type Friction =
  | { kind: "none" }
  | { kind: "confirm"; message: string }
  | { kind: "retype-title"; message: string };

export function frictionFor(intent: ShareIntent, sensitivity: Sensitivity): Friction {
  const external = intent.audience.kind === "anyone-with-link";
  if (sensitivity === "confidential" && external) {
    return { kind: "retype-title", message: "This document is confidential. Type its title to share it outside the company." };
  }
  if (external && (intent.access === "edit" || intent.expiresInDays === null)) {
    return { kind: "confirm", message: "Anyone with this link will have access. Share anyway?" };
  }
  return { kind: "none" }; // sharing with named colleagues needs no ceremony
}
```

सर्विस उन helpers का उपयोग पहले पूर्वावलोकन और दूसरे commit करने के लिए करती है। पुष्टि जाँच server पर चलती है, इसलिए एक client इसे छोड़ नहीं सकता।

```typescript
interface DocumentStore {
  sensitivityOf(documentId: string): Promise<Sensitivity>;
  replaceAcl(documentId: string, entries: AclEntry[]): Promise<void>;
}

declare const documents: DocumentStore;

export async function previewShare(intent: ShareIntent) {
  const now = new Date();
  const sensitivity = await documents.sensitivityOf(intent.documentId);
  return { sentence: describe(intent, now), friction: frictionFor(intent, sensitivity) };
}

export async function commitShare(intent: ShareIntent, confirmation: { confirmed: boolean; typedTitle?: string }): Promise<void> {
  const friction = frictionFor(intent, await documents.sensitivityOf(intent.documentId));
  if (friction.kind === "confirm" && !confirmation.confirmed) throw new Error("Confirmation required.");
  if (friction.kind === "retype-title" && confirmation.typedTitle?.trim() !== intent.documentTitle) {
    throw new Error("The title you typed does not match.");
  }
  await documents.replaceAcl(intent.documentId, toAcl(intent, new Date()));
}

// The dialog opens with the safe, common choice already selected.
export function defaultIntent(documentId: string, documentTitle: string, colleagues: string[]): ShareIntent {
  return { documentId, documentTitle, audience: { kind: "people", emails: colleagues }, access: "comment", expiresInDays: null };
}
```

इस डिज़ाइन के साथ, product manager तीन नाम और “can comment” चुनता है, “3 people you named can view and comment on "Q3 forecast" until you turn it off.” देखता है, और बिना किसी prompt के share click करता है। केवल दुर्लभ, जोखिम भरा संयोजन (link वाले किसी के लिए भी खोला गया एक गोपनीय दस्तावेज़) वास्तविक प्रयास लेता है, और वह प्रयास उस प्रकार का है जो लोगों को रुककर पढ़ने पर मजबूर करता है।

## कब उपयोग करें

- कोई भी सुरक्षा नियंत्रण जिसे सामान्य उपयोगकर्ता कॉन्फ़िगर करते हैं या जिसके साथ अंतःक्रिया करते हैं: साझाकरण, अनुमतियाँ, प्रमाणीकरण, गोपनीयता settings, चेतावनियाँ।
- प्रशासनिक consoles जहाँ operators समय के दबाव में policies तय करते हैं।
- developer-सामने वाली सुरक्षा APIs, जहाँ “उपयोगकर्ता” एक सुरक्षित और एक असुरक्षित फ़ंक्शन के बीच चुनने वाला एक programmer है।
- जगहें जहाँ आप वैकल्पिक रास्ते देखते हैं: साझा passwords, निष्क्रिय जाँचें, व्यापक “allow all” नियम। वे प्रमाण हैं कि तंत्र अपने उपयोगकर्ताओं के लिए स्वीकार्य नहीं।

## कब उपयोग न करें

- तीसरे पक्षों की रक्षा करने वाले नियंत्रण हटाने के कारण के रूप में। एक उपयोगकर्ता के लिए एक ख़तरनाक क्रिया को सुविधाजनक बनाना बाक़ी सबके लिए अस्वीकार्य हो सकता है।
- जहाँ विनियमन या सुरक्षा एक विशिष्ट, जान-बूझकर प्रक्रिया माँगती है, जैसे एक हस्ताक्षरित बदलाव अनुरोध। प्रक्रिया स्पष्ट बनाएँ, लेकिन इसे छिपाएँ नहीं।
- उस सटीकता को सरल बनाकर हटाने के कारण के रूप में जिसकी विशेषज्ञ administrators को ज़रूरत है। इसके बजाय उनके लिए एक उन्नत दृश्य दें।
- जब “उपयोगिता” एक नियंत्रण को पूरी तरह छोड़ने का आवरण हो। सिद्धांत उपयोग योग्य सुरक्षा माँगता है, कम सुरक्षा नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लोग तंत्र को दरकिनार करने के बजाय सही ढंग से उपयोग करते हैं | इरादा मॉडल वह विवरण छिपाते हैं जो कुछ उपयोगकर्ता चाहते हैं |
| कम configuration ग़लतियाँ और अति-व्यापक अनुदान | इरादों को तंत्रों में अनुवाद करना परखने के लिए अधिक कोड है |
| चेतावनियाँ अर्थपूर्ण रहती हैं क्योंकि वे दुर्लभ हैं | उपयोगकर्ता शोध चाहिए, केवल engineering नहीं |
| सादी-भाषा पूर्वावलोकन ship होने से पहले त्रुटियाँ पकड़ते हैं | अनुवाद ग़लत होने पर सरलीकृत शब्दावली भ्रमित कर सकती है |
| अक्सर सुरक्षा और उत्पादकता एक साथ सुधारता है | आनुपातिक घर्षण को जोखिम की एक विश्वसनीय धारणा चाहिए |

केंद्रीय तनाव नियंत्रण और समझ के बीच है। एक तंत्र जो हर knob उजागर करता है सटीक और अभिव्यंजक है, और उपयोगकर्ता इसे ग़लत कॉन्फ़िगर करेंगे। एक तंत्र जो कुछ इरादा-स्तरीय विकल्प देता है सही ढंग से उपयोग करने में आसान है, और हर policy व्यक्त नहीं कर सकता। इसे सामान्य, सुरक्षित इरादों को सहज बनाकर, दुर्लभ मामलों के लिए एक विशेषज्ञ पथ रखकर, और उपयोगकर्ता के पूर्वावलोकन और लागू policy दोनों को एक ही स्रोत से उत्पन्न करके हल करें ताकि वे असहमत न हो सकें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वास्तविक उपयोगकर्ताओं के साथ परखें।** Whitten और Tygar के PGP 5.0 के अध्ययन ने पाया कि अधिकांश प्रतिभागी 90 मिनट के भीतर एक संदेश को सही ढंग से sign और encrypt नहीं कर सके, भले ही interface सामान्य मानकों से अच्छा दिखता था। आप अपना कोड पढ़कर ये विफलताएँ नहीं खोजेंगे।
- **ऐसे तंत्र पसंद करें जो निर्णय हटाते हैं।** passkeys, [सिंगल साइन-ऑन](../सिंगल-साइन-ऑन/), और स्वचालित certificate नवीनीकरण उपयोगकर्ताओं से उनसे बचने को कहने के बजाय उपयोगकर्ता त्रुटि के पूरे वर्ग हटाते हैं।
- **बुरी आदतें सिखाने वाली policies सेवानिवृत्त करें।** बाध्य आवधिक password बदलाव और जटिल संरचना नियम लोगों को अनुमानित पैटर्नों की ओर धकेलते हैं; NIST SP 800-63B दोनों के विरुद्ध सलाह देता है।
- **चेतावनियों को विशिष्ट और कार्रवाई योग्य बनाएँ।** “यह link Acme के बाहर किसी को भी edit पहुँच देता है” “क्या आप निश्चित हैं?” से बेहतर काम करता है।
- **prompts गिनें।** ट्रैक करें कि हर पुष्टि कितनी बार दिखती है और उपयोगकर्ता कितनी बार इसे स्वीकार करते हैं। एक prompt जो 99.9% बार स्वीकार किया जाता है संभवतः शोर है।
- **इसे developers पर भी लागू करें।** असुरक्षित APIs का नाम ऐसा रखें कि वे असुरक्षित दिखें, और सुरक्षित API को छोटा बनाएँ, जैसा [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) और [डिफ़ॉल्ट रूप से सुरक्षित](../डिफ़ॉल्ट-रूप-से-सुरक्षित/) में।

## ज्ञात उपयोग

- पासकीज़, FIDO2 और WebAuthn मानकों पर बनी और प्रमुख operating system vendors द्वारा समर्थित, passwords को एक device unlock इशारे से बदलती हैं जो phishing का भी प्रतिरोध करता है।
- लेट्स Encrypt और ACME protocol ने TLS certificates प्राप्त करना और नवीनीकृत करना स्वचालित बनाया, जिसने एक मैनुअल, त्रुटि-प्रवण काम हटाया और HTTPS को आदर्श बनाने में मदद की।
- गूगल Chrome की टीम ने यह मापने के बाद अपनी certificate चेतावनियों को फिर से डिज़ाइन किया कि उपयोगकर्ता कैसे प्रतिक्रिया देते थे, उपयोगकर्ताओं के उन पर ध्यान देने की आवृत्ति में पर्याप्त सुधार की रिपोर्ट करते हुए (Felt और अन्य, CHI 2015)।
- कई code hosting platforms एक repository को हटाने से पहले आपसे उसका नाम टाइप करवाते हैं, जो एक अपरिवर्तनीय क्रिया के लिए आनुपातिक घर्षण है।
- एनआईएसटी SP 800-63B ने password मार्गदर्शन को संरचना नियमों और आवधिक बदलावों से दूर ले जाया, उपयोगिता शोध का हवाला देते हुए।

## संबंधित पैटर्न

- [डिफ़ॉल्ट रूप से सुरक्षित](../डिफ़ॉल्ट-रूप-से-सुरक्षित/): प्रारंभिक configuration को सुरक्षित बनाता है; psychological acceptability हर बाद की अंतःक्रिया को सुरक्षित और आसान रखता है।
- [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/): पहुँच अस्वीकार करता है जब तक दी न जाए, इसलिए एक भ्रमित उपयोगकर्ता की चूक सुरक्षित है।
- [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/): मज़बूत प्रमाणीकरण जिसका अपनाया जाना भारी रूप से इस पर निर्भर है कि इसे उपयोग करना कितना सुखद है।
- [सिंगल साइन-ऑन](../सिंगल-साइन-ऑन/): password थकान घटाता है, एक क्लासिक psychological acceptability विफलता।
- [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/): एक सरल तंत्र उपयोगकर्ताओं के समझने के साथ-साथ समीक्षकों के जाँचने में भी आसान है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): इरादा-आधारित साझाकरण संकीर्ण अनुदानों को व्यापक जितना आसान बनाता है।
- [विशेषाधिकार का पृथक्करण](../विशेषाधिकार-का-पृथक्करण/): अनुमोदन प्रवाहों को सावधानी से उपयोग करने में आसान होना चाहिए, अन्यथा वे रबर स्टैम्प में क्षय होते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, खंड 63, अंक 9, 1975। <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Alma Whitten और J. D. Tygar, “Why Johnny Can't Encrypt: A Usability Evaluation of PGP 5.0”, 8th USENIX Security Symposium, 1999। <https://www.usenix.org/conference/8th-usenix-security-symposium/why-johnny-cant-encrypt-usability-evaluation-pgp-50>
- Anne Adams और Martina Angela Sasse, “Users Are Not the Enemy”, *Communications of the ACM*, खंड 42, अंक 12, 1999।
- Cormac Herley, “So Long, and No Thanks for the Externalities: The Rational Rejection of Security Advice by Users”, New Security Paradigms Workshop, 2009।
- Lorrie Faith Cranor और Simson Garfinkel (संपादक), *Security and Usability: Designing Secure Systems That People Can Use*, O'Reilly, 2005।
- Adrienne Porter Felt और अन्य, “Improving SSL Warnings: Comprehension and Adherence”, ACM CHI Conference on Human Factors in Computing Systems, 2015।
- NIST, *Digital Identity Guidelines: Authentication and Authenticator Management*, Special Publication 800-63B। <https://pages.nist.gov/800-63-4/sp800-63b.html>
- Wikipedia, “Usable security”। <https://en.wikipedia.org/wiki/Usable_security>
- Wikipedia, “Saltzer and Schroeder's design principles”। <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
