---
title: एल्गोरिद्म बदलें
slug: एल्गोरिद्म-बदलें
category: refactorings
kind: refactoring
summary: एक function की body को एक स्पष्ट या सरल algorithm से बदलें जो वही परिणाम उत्पन्न करता है, function का नाम और signature अपरिवर्तित रखते हुए।
aliases:
  - एल्गोरिदम बदलें
  - एल्गोरिदम प्रतिस्थापन
  - Substitute Algorithm
tags:
  - refactoring
  - algorithms
  - readability
  - performance
related:
  - फ़ंक्शन-निकालें
  - फ़ंक्शन-इनलाइन-करें
  - कंडीशनल-को-विघटित-करें
  - लूप-को-पाइपलाइन-से-बदलें
  - कैरेक्टराइज़ेशन-टेस्ट
  - पहिये-का-पुनराविष्कार
  - स्ट्रैटेजी
  - समय-से-पहले-ऑप्टिमाइज़ेशन
---
# एल्गोरिद्म बदलें

## सारांश

Substitute Algorithm एक function की पूरी body को एक अलग [algorithm](https://en.wikipedia.org/wiki/Algorithm) से बदलता है जो वही उत्तर देता है। नाम, parameters, और return type वही रहते हैं; केवल “कैसे” बदलता है। आप इस तक तब पहुँचते हैं जब आपको एहसास होता है कि परिणाम की गणना करने का एक सरल तरीका है, जब एक library function पहले से काम करता है, या जब वर्तमान दृष्टिकोण सुरक्षित रूप से बदलने के लिए बहुत धीमा या बहुत उलझा है। यह Martin Fowler की *Refactoring* catalog में सबसे कुंद चाल है: कोड को एक-एक कदम सुधारने के बजाय, आप पुरानी body फेंक देते हैं और एक नई लिखते हैं।

## प्रेरणा

अधिकांश [refactorings](https://en.wikipedia.org/wiki/Code_refactoring) छोटे, यांत्रिक कदम हैं जिन्हें आप उस समस्या के बारे में ज़्यादा सोचे बिना लागू कर सकते हैं जिसे कोड हल करता है। Substitute Algorithm अलग है। यह आपसे समस्या को इतनी अच्छी तरह समझने के लिए कहता है कि आप पहचान सकें कि एक बेहतर समाधान मौजूद है, और फिर उसे पूरी तरह बदल दें।

ऐसा करने के कुछ सामान्य कारण हैं:

- **आपने एक सरल तरीका पाया।** एक function का पहला संस्करण अक्सर तब लिखा जाता है जब लेखक अभी भी समस्या को खोज रहा होता है। एक बार जब आप इसे समझ लेते हैं, तो flags से भरा एक nested loop एक lookup, एक sort, या एक अकेले pass में सिमट सकता है। Fowler का अपना उदाहरण `if` कथनों की एक श्रृंखला, हर एक एक नाम की जाँच करता, को एक सूची और एक अकेले `find` से बदलता है।
- **एक library पहले से यह करती है।** हाथ से लिखा तिथि अंकगणित, dedup, समूहन, या string padding को आमतौर पर एक मानक library call से बदला जा सकता है जो आज आप जो कुछ भी लिखेंगे उससे बेहतर परीक्षित है। [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/) देखें।
- **algorithm अब data में फ़िट नहीं होता।** एक O(n²) तुलना जो 50 records के लिए ठीक थी 50,000 पर एक production घटना बन जाती है। एक अलग algorithm, मौजूदा में एक बदलाव नहीं, वह है जो इसे ठीक करता है।
- **आप व्यवहार बदलने वाले हैं।** अगर वर्तमान कोड इतना उलझा है कि अगली आवश्यकता जोड़ना जोखिम भरा है, तो इसे एक ऐसे आकार में फिर से लिखना सस्ता हो सकता है जो बदलाव को स्पष्ट बनाता है, और फिर बदलाव को एक अलग कदम के रूप में करना।

दूसरे संस्करण में Fowler की सलाह पहले विघटित करना है। एक बड़ा, जटिल function एक चाल में प्रतिस्थापित करने के लिए बहुत बड़ा है, और आप आश्वस्त नहीं होंगे कि प्रतिस्थापन समतुल्य है। इसे टुकड़ों में तोड़ने के लिए [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) और [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) का उपयोग करें, और फिर उस एक छोटे टुकड़े का algorithm प्रतिस्थापित करें जो इसका हक़दार है। प्रतिस्थापन एक ऐसे function पर सबसे अच्छा काम करता है जो दिमाग़ में रखने के लिए पर्याप्त छोटा है और जिसका एक स्पष्ट अनुबंध है।

सुरक्षा जाल यहाँ लगभग किसी भी अन्य refactoring से अधिक मायने रखता है। क्योंकि आप मौजूदा पंक्तियों को ले जाने के बजाय नया तर्क लिख रहे हैं, हर किनारे का मामला जिसे पुराने कोड ने संभाला (अक्सर संयोग से) कुछ ऐसा है जिसे नया कोड अलग तरह से संभाल सकता है। अच्छे परीक्षण, या पुराने और नए outputs की एक प्रत्यक्ष तुलना, वह है जो इसे उम्मीद के साथ जुड़े एक rewrite के बजाय एक refactoring बनाता है।

## प्रक्रिया

1. **लक्ष्य को छोटा करें।** सुनिश्चित करें कि जिस कोड को आप बदलना चाहते हैं वह एक स्पष्ट input और output वाले एक अकेले function में रहता है। अगर नहीं, तो पहले इसे निकालें। function जितना छोटा, यह साबित करना उतना आसान कि प्रतिस्थापन समतुल्य है।
2. **वर्तमान व्यवहार को पिन करें।** सुनिश्चित करें कि परीक्षण function को कवर करते हैं, अजीब मामलों सहित: ख़ाली input, दोहराव, बराबरी, सीमा मान, और अमान्य data। अगर कोड legacy और बिना परीक्षण का है, तो [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) लिखें जो दर्ज करें कि यह आज वास्तव में क्या करता है, न कि आप क्या सोचते हैं कि इसे करना चाहिए।
3. **नया algorithm पुराने के साथ लिखें।** इसे एक अस्थायी नाम दें, या पुरानी body को एक दूसरे function में रखें, ताकि आप दोनों को call कर सकें। पहले सबसे सरल सही संस्करण पसंद करें; केवल तभी optimize करें जब आपके पास एक मापा गया कारण हो।
4. **पुराने और नए की तुलना करें।** मौजूदा परीक्षणों को नए संस्करण के विरुद्ध चलाएँ। फिर आगे जाएँ: कई inputs उत्पन्न करें (यादृच्छिक रूप से, या production नमूनों से) और assert करें कि पुराने और नए functions हर एक पर सहमत हैं। यह differential जाँच उन किनारे के मामलों को खोजने का सबसे तेज़ तरीका है जिनके लिए किसी ने परीक्षण नहीं लिखा।
5. **तय करें कि “वही” का क्या मतलब है।** अगर outputs केवल उन तरीकों से भिन्न हैं जिन्हें callers देख नहीं सकते, जैसे एक अक्रमित collection का क्रम, तो इसे प्रलेखित करें और तुलना को सामान्य करें। अगर वे एक ऐसे तरीके से भिन्न हैं जिसे callers देख सकते हैं, तो रुकें: या तो नया algorithm ठीक करें या अंतर को एक अलग commit में एक जानबूझकर व्यवहार बदलाव के रूप में मानें।
6. **body बदलें।** पुरानी body को नई से बदलें, अस्थायी function हटाएँ, और पूर्ण परीक्षण suite चलाएँ। commit करें।
7. **तुलना परीक्षण केवल तब तक रखें जब तक यह उपयोगी हो।** एक बार पुराना implementation चला गया, differential परीक्षण के पास तुलना करने के लिए कुछ नहीं है। इसके पाए किनारे के मामलों को सामान्य unit tests में बदलें।

## उदाहरण

एक coworking कंपनी के लिए एक room booking सर्विस में एक function है जो दोहरी bookings खोजता है। यह तब लिखा गया था जब हर location में एक दर्जन कमरे और एक दिन में कुछ दर्जन bookings थीं। अब यह हर location पर रात में चलता है और मिनट लेता है।

```typescript
export interface Booking {
  id: string;
  roomId: string;
  start: Date;
  end: Date;
}

/** Returns every pair of bookings that overlap in the same room. */
export function findConflicts(bookings: readonly Booking[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  for (let i = 0; i < bookings.length; i++) {
    for (let j = i + 1; j < bookings.length; j++) {
      const a = bookings[i]!;
      const b = bookings[j]!;
      if (a.roomId === b.roomId) {
        if (a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime()) {
          conflicts.push([a.id, b.id]);
        }
      }
    }
  }
  return conflicts;
}
```

कोड सही है, लेकिन यह हर booking की तुलना हर अन्य booking से करता है, अलग कमरों वालों सहित। एक बेहतर algorithm bookings को कमरे द्वारा समूहित करता है, हर समूह को आरंभ समय द्वारा sort करता है, और इसके ज़रिए sweep करता है उन bookings की एक सूची रखते हुए जो अभी भी “सक्रिय” हैं। केवल सक्रिय bookings वर्तमान से ओवरलैप कर सकती हैं।

इसे लिखने से पहले, व्यवहार को पिन करें। कुछ केंद्रित परीक्षण अनुबंध का वर्णन करते हैं, और एक differential परीक्षण हज़ारों यादृच्छिक inputs पर पुराने और नए संस्करणों की तुलना करता है। जोड़ी का क्रम और परिणाम में जोड़ियों का क्रम अनुबंध का भाग नहीं है (callers उन्हें एक set में रखते हैं), इसलिए तुलना उन्हें सामान्य करती है।

```typescript
import { findConflicts as findConflictsOld } from "./conflicts-old.js";
import { findConflicts as findConflictsNew, type Booking } from "./conflicts.js";

function normalize(pairs: Array<[string, string]>): string[] {
  return pairs.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)).sort();
}

function randomBookings(count: number): Booking[] {
  const day = Date.UTC(2026, 4, 4);
  return Array.from({ length: count }, (_, i) => {
    const startMinutes = Math.floor(Math.random() * 48) * 15;
    const lengthMinutes = Math.floor(Math.random() * 9) * 15; // 0 to 120, zero included on purpose
    return {
      id: `B${i}`,
      roomId: `R${Math.floor(Math.random() * 4)}`,
      start: new Date(day + startMinutes * 60_000),
      end: new Date(day + (startMinutes + lengthMinutes) * 60_000),
    };
  });
}

test("new conflict finder agrees with the old one", () => {
  for (let run = 0; run < 2_000; run++) {
    const bookings = randomBookings(Math.floor(Math.random() * 30));
    expect(normalize(findConflictsNew(bookings))).toEqual(normalize(findConflictsOld(bookings)));
  }
});
```

sweep का पहला संस्करण ऐसा दिखता था:

```typescript
// First attempt: fails the differential test.
for (const booking of sorted) {
  active = active.filter((other) => other.end.getTime() > booking.start.getTime());
  for (const other of active) conflicts.push([other.id, booking.id]);
  active.push(booking);
}
```

differential परीक्षण कुछ runs के भीतर विफल हुआ। दोषी एक शून्य-लंबाई booking थी, जहाँ `start` `end` के बराबर है। पुराने कोड ने इसे कभी संघर्ष के रूप में रिपोर्ट नहीं किया, क्योंकि `a.start < b.end` false है जब `b` की कोई अवधि नहीं है और यह `a` के उसी क्षण शुरू होता है। पहले sweep ने इसे रिपोर्ट किया। क्या एक शून्य-लंबाई booking एक संघर्ष है? शायद नहीं, लेकिन यह तय करना एक product प्रश्न है, और यह एक refactoring है। इसलिए नया algorithm पुराने नियम को स्पष्ट रूप से रखता है:

```typescript
export function findConflicts(bookings: readonly Booking[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  const byRoom = Map.groupBy(bookings, (booking) => booking.roomId);

  for (const roomBookings of byRoom.values()) {
    const sorted = roomBookings.toSorted((a, b) => a.start.getTime() - b.start.getTime());
    let active: Booking[] = [];

    for (const booking of sorted) {
      const start = booking.start.getTime();
      const end = booking.end.getTime();
      active = active.filter((other) => other.end.getTime() > start);
      for (const other of active) {
        if (other.start.getTime() < end) conflicts.push([other.id, booking.id]);
      }
      active.push(booking);
    }
  }
  return conflicts;
}
```

(`Map.groupBy` और `toSorted` को `tsconfig.json` में एक ES2023 या ES2024 `lib` setting चाहिए; पुराने targets पर, एक छोटा समूहन loop और `[...roomBookings].sort(...)` वही काम करते हैं।)

callers बिल्कुल नहीं बदलते:

```typescript
const tonight = await bookingRepository.findForDate(new Date("2026-05-04"));
const conflicts = findConflicts(tonight);
for (const [first, second] of conflicts) {
  await alerts.notifyFrontDesk(`Bookings ${first} and ${second} overlap`);
}
```

नया संस्करण एक pass में कमरे द्वारा समूहित करता है, हर कमरे को एक बार sort करता है, और केवल उन bookings की तुलना करता है जिनकी समय ranges ओवरलैप कर सकती हैं। सैकड़ों कमरों में फैली हज़ारों bookings की एक विशिष्ट रात के लिए, यह लाखों तुलनाओं को कुछ हज़ार में बदलता है। शून्य-लंबाई मामला अब एक नामित unit test है, differential परीक्षण को पुरानी file के साथ सेवानिवृत्त किया जा सकता है, और अगर product टीम बाद में तय करती है कि शून्य-लंबाई bookings को संघर्ष करना चाहिए, तो वह बदलाव एक स्पष्ट स्थान में एक शर्त है।

operations के क्रम पर ध्यान दें: गति वृद्धि प्रेरणा थी, लेकिन शुद्धता पहले आई। अगर आपने body बदलकर इसे ship कर दिया होता, तो शून्य-लंबाई अंतर एक front desk पर एक अस्पष्ट alert के रूप में सामने आता।

## कब उपयोग करें

- **जब आप उसी परिणाम की गणना करने का एक स्पष्ट रूप से सरल तरीका देखते हैं।** विशेष मामलों का एक क्रम जो वास्तव में एक टेबल लुकअप है, एक लूप जो वास्तव में एक लाइब्रेरी कॉल है, या एक रिकर्सिव समाधान जो वास्तव में एक अकेला पास है।
- **जब एक मानक लाइब्रेरी या एक विश्वसनीय निर्भरता पहले से इसे लागू करती है।** हाथ से बनी सॉर्टिंग, समूहन, तिथि गणित, या पार्सिंग को प्लेटफ़ॉर्म संस्करण से बदलना वह कोड हटाता है जिसे आप अन्यथा बनाए रखेंगे।
- **जब माप दिखाता है कि एल्गोरिदम बाधा है।** एक प्रोफ़ाइलर एक फ़ंक्शन की ओर इशारा करता है, और सुधार मौजूदा लूप को सूक्ष्म-ट्यून करने के बजाय एक बेहतर [data structure](https://en.wikipedia.org/wiki/Data_structure) या दृष्टिकोण है।
- **जब आपको एक फ़ंक्शन का व्यवहार बदलने की ज़रूरत है और वर्तमान कार्यान्वयन आपसे लड़ता है।** पहले प्रतिस्थापित करें, व्यवहार अपरिवर्तित के साथ, ताकि अगला फ़ीचर बदलाव छोटा और समीक्षा योग्य हो।
- **जब फ़ंक्शन छोटा है और परीक्षणों द्वारा अच्छी तरह कवर है।** यह वह स्थिति है जो एक पूर्ण बदलाव को सुरक्षित बनाती है।

## कब उपयोग न करें

- **जब function बड़ा और उलझा है।** एक 200-पंक्ति function को एक चाल में प्रतिस्थापित करना एक rewrite है, एक refactoring नहीं। पहले इसे [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के साथ विघटित करें, फिर उन भागों को प्रतिस्थापित करें जिन्हें इसकी ज़रूरत है।
- **जब आप समतुल्यता सत्यापित नहीं कर सकते।** परीक्षणों या पुराने और नए outputs की तुलना करने के एक तरीके के बिना, आप नहीं जानेंगे कि callers किन संयोगिक व्यवहारों पर निर्भर करते हैं। कुछ भी छूने से पहले characterization tests लिखें।
- **जब “सरल” रुचि का विषय है।** एक पठनीय loop को combinators की एक घनी श्रृंखला से बदलना, या इसका उलटा, कुछ सुधारे बिना review समय लेता है और जोखिम जोड़ता है। [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) का उपयोग करें जब pipeline स्पष्ट रूप से अधिक स्पष्ट हो, और अन्यथा इसे अकेला छोड़ दें।
- **जब तेज़ algorithm की ज़रूरत नहीं है।** एक चतुर algorithm आमतौर पर पढ़ने में कठिन होता है। अगर वर्तमान यथार्थवादी data के लिए पर्याप्त तेज़ है, तो सौदा ख़राब है। [समय से पहले ऑप्टिमाइज़ेशन](../समय-से-पहले-ऑप्टिमाइज़ेशन/) देखें।
- **जब आप वास्तव में व्यवहार बदलना चाहते हैं।** एक ही commit में एक bug ठीक करना और एक algorithm प्रतिस्थापित करना दोनों की समीक्षा और revert करना कठिन बनाता है। उन्हें दो अलग कदमों के रूप में करें।
- **जब आपको run time पर अलग algorithms की ज़रूरत है।** अगर algorithm का चुनाव configuration, data आकार, या ग्राहक पर निर्भर करता है, तो आप [स्ट्रैटेजी](../स्ट्रैटेजी/) pattern चाहते हैं, एक बार का प्रतिस्थापन नहीं।

## संबंधित पैटर्न

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): इसे प्रतिस्थापित करने से पहले algorithm को एक छोटे function में अलग करें।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): कभी-कभी सबसे स्पष्ट नया algorithm पहले उन helpers को inline करने से आता है जो एक सरल विचार को कई स्थानों में विभाजित करते हैं।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): एक जटिल conditional को नामित भागों में तोड़ें, जो अक्सर प्रकट करता है कि एक भाग को पूरी तरह बदला जा सकता है।
- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): एक संकीर्ण, अधिक यांत्रिक प्रतिस्थापन जो algorithm के विचार को बदले बिना एक loop को एक collection pipeline के रूप में फिर से लिखता है।
- [इनलाइन कोड को फ़ंक्शन कॉल से बदलें](../इनलाइन-कोड-को-फ़ंक्शन-कॉल-से-बदलें/): छोटा चचेरा भाई, जहाँ एक टुकड़ा (एक पूरी function body के बजाय) पहले से मौजूद कोड की एक call से बदला जाता है।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): वे परीक्षण जो वर्तमान व्यवहार दर्ज करते हैं ताकि आप साबित कर सकें कि प्रतिस्थापन ने इसे संरक्षित किया।
- [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/): वह anti-pattern जिसका यह refactoring अक्सर इलाज करती है, custom कोड को एक मानक implementation से बदलकर।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): जब कई algorithms को सह-अस्तित्व में रहना और run time पर चुना जाना हो, बजाय एक के दूसरे को स्थायी रूप से बदलने के।
- [समय से पहले ऑप्टिमाइज़ेशन](../समय-से-पहले-ऑप्टिमाइज़ेशन/): एक माप के बिना एक पठनीय algorithm को एक तेज़, कठिन से न बदलने का कारण।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Substitute Algorithm encapsulation पर अध्याय को बंद करता है, प्रतिस्थापन से पहले विघटित करने की सलाह के साथ। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Substitute Algorithm”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/substituteAlgorithm.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, methods को compose करने वाली refactorings में।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। characterization tests और एक implementation बदलने से पहले व्यवहार को पिन करने की अन्य तकनीकें।
- Koen Claessen और John Hughes, “QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs”, *Proceedings of the Fifth ACM SIGPLAN International Conference on Functional Programming (ICFP)*, 2000। property-based testing का मूल, ऊपर उपयोग की गई differential जाँच का सामान्य रूप। <https://doi.org/10.1145/351240.351266>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। item “Know and use the libraries” हाथ से लिखे algorithms को मानक वालों से बदलने का पक्ष रखता है।
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, और Clifford Stein, *Introduction to Algorithms*, चौथा संस्करण, MIT Press, 2022। उन algorithms के लिए एक संदर्भ जिन्हें आप प्रतिस्थापित करने की संभावना रखते हैं।
- Alexander Shvets, “Substitute Algorithm”, Refactoring.Guru। <https://refactoring.guru/substitute-algorithm>
- Wikipedia, “Test oracle”। एक परीक्षण कैसे तय करता है कि एक output सही है इस पर पृष्ठभूमि; एक differential परीक्षण में, पुराना implementation वह भूमिका निभाता है। <https://en.wikipedia.org/wiki/Test_oracle>
