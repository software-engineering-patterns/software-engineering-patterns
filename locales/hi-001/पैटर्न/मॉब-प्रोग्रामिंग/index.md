---
title: मॉब प्रोग्रामिंग
slug: मॉब-प्रोग्रामिंग
category: organizational
kind: pattern
summary: पूरी टीम एक ही चीज़ पर, एक ही समय, एक computer पर काम करती है, एक व्यक्ति टाइप करता है और बाकी navigate करते हैं, हर कुछ मिनटों में टाइप करने वाले को घुमाते हुए।
aliases:
  - मॉब प्रोग्रामिंग
  - समूह प्रोग्रामिंग
  - सॉफ़्टवेयर टीमिंग
  - एन्सेम्बल प्रोग्रामिंग
  - मॉबिंग
  - Mob Programming
  - Software Teaming
  - Ensemble Programming
  - Mobbing
tags:
  - collaboration
  - knowledge-sharing
  - flow
  - extreme-programming
related:
  - पेयर-प्रोग्रामिंग
  - कोड-रिव्यू
  - सामूहिक-कोड-स्वामित्व
  - क्रॉस-फ़ंक्शनल-टीम
  - वर्क-इन-प्रोग्रेस-सीमा
  - टाइमबॉक्सिंग
  - रेट्रोस्पेक्टिव
  - हीरो-डेवलपर
---
# मॉब प्रोग्रामिंग

## सारांश

mob programming में, पूरी टीम (अक्सर तीन से छह लोग, कभी-कभी testers, designers, और product लोगों सहित) एक कार्य पर एक साथ काम करती है। एक व्यक्ति, driver, टाइप करता है; बाकी सब navigate करते हैं, एक साथ तय करते हुए कि कोड को क्या करना चाहिए। driver एक छोटे timer पर घूमता है, अक्सर हर कुछ मिनटों में। यह व्यर्थ लगता है, और इसका अभ्यास करने वाली टीमें विपरीत रिपोर्ट करती हैं: कम प्रतीक्षा, तेज़ निर्णय, और हर किसी द्वारा साझा ज्ञान।

## अन्य नाम

सॉफ़्टवेयर टीमिंग (Software Teaming, वह नाम जिसे Woody Zuill अब पसंद करते हैं), एन्सेम्बल प्रोग्रामिंग (Ensemble Programming, Emily Bache और अन्य द्वारा उपयोग जो एक कम आक्रामक-ध्वनि वाला शब्द चाहते थे), मॉबिंग (Mobbing)। “Posse programming” एक पहले का, समान विचार था।

## उद्देश्य

टीम का सारा ज्ञान और कौशल एक साथ काम के सबसे महत्वपूर्ण एकल टुकड़े पर लगाएँ, ताकि प्रश्नों का तुरंत उत्तर मिले, निर्णय बैठकों या समीक्षाओं की प्रतीक्षा न करें, और हर टीम सदस्य लिखा जा रहा कोड सीखे।

## समस्या

पाँच की एक टीम एक insurance quoting सिस्टम बनाए रखती है। हर developer एक अलग ticket लेता है। एक सामान्य दिन ऐसा दिखता है: Ana rating tables के बारे में एक प्रश्न का उत्तर देने के लिए Jun की प्रतीक्षा में अवरुद्ध हैं। Jun अपने ticket में गहरे हैं और दो घंटे बाद उत्तर देते हैं। Kofi एक pull request खोलते हैं जो किसी के समीक्षा करने से पहले एक दिन पड़ा रहता है, फिर एक डिज़ाइन चर्चा से बदलाव चाहिए जो उनके शुरू करने से पहले होनी चाहिए थी। Lea पाती हैं कि उनका ticket Ana के बदलाव से टकराता है, और दोनों एक merge सुलझाने में एक दोपहर बिताते हैं। product स्वामी एक status अद्यतन माँगते हैं और पाँच अलग आंशिक उत्तर पाते हैं।

हर कोई व्यस्त है, लेकिन चालू काम पाँच मदें चौड़ा है, हर मद अन्य लोगों की प्रतीक्षा करती है, और टीम का वास्तविक throughput कम है। ज्ञान silo में है: केवल Jun rating tables समझते हैं, केवल Kofi PDF generation समझते हैं। टीम का दैनिक stand-up ज़्यादातर इस बारे में है कि कौन किससे अवरुद्ध है।

## संदर्भ और प्रभावी कारक

- **प्रतीक्षा lead time पर हावी है।** एक ticket के जीवन का अधिकांश हिस्सा उत्तरों, समीक्षाओं, merges, या निर्णयों की प्रतीक्षा में बीतता है, उस पर काम होने में नहीं।
- **ऊँचा चालू काम समस्याएँ छिपाता है।** पाँच समानांतर मदें हर एक व्यस्त दिखती हैं जबकि कोई समाप्त नहीं होती।
- **ज्ञान असमान रूप से फैला है।** हर विशेषज्ञ अपने क्षेत्र के लिए एक अड़चन बन जाता है।
- **उपयोग बुरा दिखता है।** एक keyboard पर पाँच लोग output का पाँचवाँ हिस्सा उत्पन्न करते दिखते हैं।
- **हर कोई समूहों में फलता-फूलता नहीं।** निरंतर सहयोग अंतर्मुखी लोगों को थका सकता है, और प्रभावी आवाज़ें हावी हो सकती हैं।
- **कुछ काम प्रकृति से समानांतर है।** स्वतंत्र, अच्छी तरह समझे कार्य पाँच दिमाग़ों से लाभान्वित नहीं होते।

## समाधान

टीम को एक साझा screen (एक कमरे में एक बड़ा monitor और projector, या remote रूप से एक screen share) के आसपास इकट्ठा करें और एक मद पर तब तक काम करें जब तक यह done न हो। ये भूमिकाएँ और नियम उपयोग करें:

- **Driver**: keyboard पर बैठा व्यक्ति। सामान्य strong-style रूप में, driver तय नहीं करता कि क्या लिखना है; वे navigators के इरादे को कोड में अनुवाद करते हैं। यह हर विचार को समूह से बहता रखता है।
- **Navigators**: बाकी सब। वे चर्चा करते हैं और तय करते हैं कि आगे क्या करना है, abstraction के उच्चतम स्तर पर जिस पर driver कार्य कर सके (हर keystroke निर्देशित करने के बजाय “इसे एक function में निकालें”)।
- **नामित navigator** (वैकल्पिक): एक व्यक्ति जो किसी दिए क्षण में समूह के लिए बोलता है, बड़े mobs में उपयोगी।
- **Timer और rotation**: driver हर कुछ मिनटों में बदलता है (आमतौर पर चार से पंद्रह)। हर व्यक्ति बारी से drive करता है, ताकि हर कोई जुड़ा रहे।
- **विराम और retrospectives**: बार-बार छोटे विराम, और हर दिन या session के अंत में एक छोटा [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/)।

टीम backlog से एक समय में एक मद खींचती है। यह एक चरम [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/) है: प्रति टीम एक का WIP। प्रश्नों का तुरंत उत्तर मिलता है क्योंकि जानने वाला व्यक्ति कमरे में है। समीक्षाएँ निरंतर होती हैं, इसलिए कोई pull request queue नहीं। क्योंकि हर कोई drive करता है, कोई किसी और की विशेषज्ञता के पीछे नहीं छिप सकता, और टीम करके [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/) बनाती है।

mob programming पूरी टीम तक बढ़ाया [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) है। जोड़ी बनाना एक समय में दो लोगों के बीच ज्ञान फैलाता है और पूरी टीम तक पहुँचने के लिए जोड़ी rotation की ज़रूरत है; mobbing एक साथ सब तक पहुँचता है। दोनों अतुल्यकालिक [कोड रिव्यू](../कोड-रिव्यू/) के तुल्यकालिक विकल्प हैं।

## संरचना

```mermaid
flowchart LR
    subgraph Mob["One shared screen, one task"]
        D[Driver at keyboard]
        N1[Navigator] --> D
        N2[Navigator] --> D
        N3[Navigator] --> D
    end
    T((Timer)) -- "every few minutes" --> R[Rotate: driver joins navigators, next navigator drives]
    R --> D
    Mob --> B[Break and short retrospective]
```

navigators driver को इरादा भेजते हैं, जो इसे कोड में बदलता है। एक timer rotation को मजबूर करता है, इसलिए driver navigators में शामिल होता है और अगला व्यक्ति बैठता है। कुछ rotations के बाद समूह एक विराम लेता है, और session के अंत में यह विचार करता है कि सहयोग कैसा रहा। remote mobs उसी loop का पालन करते हैं, भौतिक keyboard अदला-बदली को एक version control handoff (चालू काम commit करें, अगला driver इसे pull करे) से बदलते हुए।

## उदाहरण

एक mob का मुख्य उपकरण rotation timer है। नीचे का TypeScript एक छोटा timer और session tracker है जिसे एक टीम एक terminal या एक साझा web पृष्ठ में चला सकती है। यह drivers को एक निश्चित क्रम में घुमाता है, कई rotations के बाद विराम निर्धारित करता है, बाहर जाने वाले लोगों को छोड़ता है, और दर्ज करता है कि किसने drive किया ताकि टीम अपने retrospective में जाँच सके कि driving समय निष्पक्ष रूप से फैला था।

```typescript
interface MobSettings {
  rotationMinutes: number;     // driver turn length
  rotationsBeforeBreak: number;
  breakMinutes: number;
}

type MobEvent =
  | { kind: "drive"; driver: string; nextDriver: string; endsAt: Date }
  | { kind: "break"; endsAt: Date }
  | { kind: "idle"; reason: string };

export class MobSession {
  private order: string[];
  private away = new Set<string>();
  private lastDriver: string | null = null;
  private rotationsSinceBreak = 0;
  private readonly driveMinutes = new Map<string, number>();

  constructor(
    members: readonly string[],
    private readonly settings: MobSettings,
    private readonly now: () => Date = () => new Date(),
  ) {
    if (members.length < 3) throw new Error("A mob needs at least three people; with two, pair instead.");
    this.order = [...members];
  }

  join(name: string): void {
    this.away.delete(name);
    if (!this.order.includes(name)) this.order.push(name);
  }

  stepOut(name: string): void {
    this.away.add(name);
  }

  private presentCount(): number {
    return this.order.filter((n) => !this.away.has(n)).length;
  }

  /** The first present member after `name` in seating order, wrapping around. */
  private presentAfter(name: string | null): string {
    const start = name === null ? 0 : this.order.indexOf(name) + 1;
    for (let i = 0; i < this.order.length; i++) {
      const candidate = this.order[(start + i) % this.order.length]!;
      if (!this.away.has(candidate)) return candidate;
    }
    throw new Error("nobody present");
  }

  /** Call when the timer fires. Returns what the mob should do next. */
  next(): MobEvent {
    if (this.presentCount() < 2) return { kind: "idle", reason: "not enough people present" };

    if (this.rotationsSinceBreak >= this.settings.rotationsBeforeBreak) {
      this.rotationsSinceBreak = 0;
      return { kind: "break", endsAt: this.minutesFromNow(this.settings.breakMinutes) };
    }

    const driver = this.presentAfter(this.lastDriver);
    const nextDriver = this.presentAfter(driver);
    this.lastDriver = driver;
    this.rotationsSinceBreak++;
    this.driveMinutes.set(driver, (this.driveMinutes.get(driver) ?? 0) + this.settings.rotationMinutes);
    return { kind: "drive", driver, nextDriver, endsAt: this.minutesFromNow(this.settings.rotationMinutes) };
  }

  /** Summary for the retrospective. */
  drivingSummary(): Record<string, number> {
    return Object.fromEntries(this.order.map((n) => [n, this.driveMinutes.get(n) ?? 0]));
  }

  private minutesFromNow(minutes: number): Date {
    return new Date(this.now().getTime() + minutes * 60_000);
  }
}
```

quoting टीम के लिए एक सुबह का session। clock inject किया गया है ताकि नीचे का run नियतात्मक हो, वही तकनीक जो आप timer का परीक्षण करने के लिए उपयोग करेंगे:

```typescript
let clock = new Date("2026-03-02T09:00:00Z");
const session = new MobSession(
  ["Ana", "Jun", "Kofi", "Lea", "Sam"],
  { rotationMinutes: 7, rotationsBeforeBreak: 6, breakMinutes: 10 },
  () => clock,
);

const announce = (e: MobEvent): void => {
  if (e.kind === "drive") console.log(`${e.driver} drives until ${e.endsAt.toISOString().slice(11, 16)}; ${e.nextDriver} is next`);
  else if (e.kind === "break") console.log(`Break until ${e.endsAt.toISOString().slice(11, 16)}`);
  else console.log(`Paused: ${e.reason}`);
};

for (let turn = 0; turn < 8; turn++) {
  if (turn === 3) session.stepOut("Lea"); // customer call
  if (turn === 5) session.join("Lea");
  const event = session.next();
  announce(event);
  clock = event.kind === "idle" ? clock : event.endsAt;
}
console.log(session.drivingSummary());
// Ana drives until 09:07; Jun is next
// Jun drives until 09:14; Kofi is next
// Kofi drives until 09:21; Lea is next
// Sam drives until 09:28; Ana is next
// Ana drives until 09:35; Jun is next
// Jun drives until 09:42; Kofi is next
// Break until 09:52
// Kofi drives until 09:59; Lea is next
// { Ana: 14, Jun: 14, Kofi: 14, Lea: 0, Sam: 7 }
```

Lea अपनी बारी से ठीक पहले एक ग्राहक call के लिए बाहर गईं, इसलिए rotation ने उन्हें छोड़ा और Sam पर गया, बैठने के क्रम में अपनी जगह रखते हुए। जब वे लौटीं तो navigators में फिर से शामिल हुईं और विराम के बाद drive करने वाली अगली हैं। छह rotations के बाद session ने एक विराम की घोषणा की। driving सारांश retrospective को खिलाता है: यहाँ यह दिखाता है कि Lea ने अभी तक drive क्यों नहीं किया, और एक सप्ताह में यह दिखाता है कि कोई लगातार दूसरों से कहीं कम drive कर रहा है या नहीं (देर से आना, बैठकें, या चुपचाप keyboard से बचना)। mob.sh जैसे उपकरण इसके ऊपर remote handoff जोड़ते हैं: `mob next` चालू काम को एक साझा branch में commit और push करता है ताकि अगला driver इसे pull कर सके।

## कब उपयोग करें

- टीम में ऊँचा चालू काम, कई अवरुद्ध tickets, और उत्तरों और समीक्षाओं के लिए लंबी प्रतीक्षाएँ हैं।
- ज्ञान silo में है, और आप चाहते हैं कि हर कोई सिस्टम के हर हिस्से में काम कर सके।
- काम जटिल, उच्च-जोखिम, या सबके लिए नया है, जैसे एक कठिन production incident, एक नई architecture, या एक अपरिचित technology।
- एक साथ कई लोगों की onboarding, या testers, designers, या domain विशेषज्ञों को कोड के निकट लाना।
- टीम को परिपाटियों, डिज़ाइन, या एक नई तकनीक पर सहमत होना है, और इसे एक साथ करना इसे लिखने और बहस करने से तेज़ है।
- अतुल्यकालिक code review आपके वितरण प्रवाह में अड़चन है।

## कब उपयोग न करें

- काम स्वतंत्र, अच्छी तरह समझे कार्यों में बँटता है जिन्हें किसी चर्चा की ज़रूरत नहीं, जैसे नियमित upgrades का एक batch।
- टीम एक screen के आसपास फ़िट होने के लिए बहुत बड़ी है; लगभग छह से आठ लोगों से आगे, जुड़ाव गिरता है। दो mobs या जोड़ों में बाँटें।
- सदस्य कार्य घंटे साझा नहीं कर सकते, क्योंकि समय क्षेत्र या समय-सारणियाँ पर्याप्त अतिव्याप्त नहीं होतीं।
- टीम में कम [psychological safety](https://en.wikipedia.org/wiki/Psychological_safety) है, और एक सार्वजनिक screen लोगों को रक्षात्मक बनाएगी। पहले जोड़ों में भरोसा बनाएँ।
- प्रबंधन mob को लोगों की निगरानी के तरीके के रूप में उपयोग करने का इरादा रखता है। प्रथा टीम द्वारा इसे चुनने और tune करने पर निर्भर है।
- एक अकेले विशेषज्ञ कार्य को गहरी अकेली एकाग्रता चाहिए, जैसे एक लंबा विनिर्देश पढ़ना। एक व्यक्ति को अनुसंधान करने दें, फिर परिणाम mob में वापस लाएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उत्तरों, समीक्षाओं, और निर्णयों के लिए लगभग शून्य प्रतीक्षा | उपयोग metrics से व्यर्थ दिखता है; कुछ managers को उचित ठहराना कठिन |
| एक की WIP सीमा: काम ढेर होने के बजाय समाप्त होता है | थकाऊ; विराम और एक स्थायी लय चाहिए |
| ज्ञान एक साथ पूरी टीम में फैलता है | सुविधा के बिना प्रभावी आवाज़ें हावी हो सकती हैं |
| कोई pull request queue नहीं; कोड लिखते समय समीक्षित होता है | remote टीमों के लिए साझा कार्य घंटे और अच्छा tooling चाहिए |
| onboarding और cross-skilling एक दुष्प्रभाव के रूप में होते हैं | समानांतर करने योग्य, नियमित काम इसे बाँटने से धीमा है |

केंद्रीय तनाव संसाधन दक्षता और प्रवाह दक्षता के बीच है। एक कार्य पर पाँच लोग सबसे कम संसाधन-कुशल व्यवस्था है जो आप एक whiteboard पर खींच सकते हैं। लेकिन कई टीमों में, वास्तविक बाधा टाइपिंग गति नहीं है: यह ज्ञान, निर्णयों, और समीक्षाओं की प्रतीक्षा है, और भटके काम को integrate करना। mobbing उन प्रतीक्षाओं को लगभग पूरी तरह हटाता है, इसलिए मद शुरू से अंत तक पूरी गति से चलती है। इसे आज़माने वाली टीमें अक्सर पाती हैं कि उनका throughput स्थिर रहता या बढ़ता है, जबकि दोष और फिर से काम गिरते हैं। इसे एक प्रयोग मानें: दो सप्ताह mob करें, lead time और बच निकले दोष मापें, और डेटा के साथ तय करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक timer पर, सख़्ती से घुमाएँ।** छोटी बारियाँ हर किसी को जुड़ा रखती हैं। timer छोड़ें और सबसे आत्मविश्वासी व्यक्ति पूरी सुबह drive करेगा।
- **strong style उपयोग करें।** driver वह लिखता है जो navigators तय करते हैं। विशेषज्ञ navigate करते और समझाते हैं; नौसिखिए drive करते और सीखते हैं।
- **उच्चतम उपयोगी स्तर पर बात करें।** एक अनुभवी driver से “एक समाप्त policy के लिए एक परीक्षण जोड़ें” कहें; किसी नए को अधिक विवरण दें।
- **विराम लें।** लगभग हर घंटे एक दस-मिनट का विराम सामान्य है। हर दिन, पूरे दिन, बिना विराम के mobbing थकान की ओर ले जाता है।
- **दैनिक retrospect करें।** दिन के अंत में पाँच-मिनट का विचार अधिकांश घर्षण को जल्दी ठीक करने के लिए पर्याप्त है।
- **remote handoffs को तेज़ बनाएँ।** हर rotation पर चालू काम को एक साझा branch में commit करें (mob.sh इसे स्वचालित करता है) और trunk में merge करने से पहले squash करें।
- **लोगों को बाहर जाने दें।** mobs सबसे अच्छा तब काम करते हैं जब कोई भी अनुमति माँगे बिना एक call लेने या ऊर्जा भरने के लिए जा सके; rotation अनुकूलित होता है।
- **ज़रूरत हो तो चुनिंदा रूप से mob करें।** कुछ टीमें नए, जोखिम भरे, या अस्पष्ट काम पर mob करती हैं और नियमित काम के लिए जोड़ों में बँटती हैं। वह प्रयोग का एक वैध परिणाम है।

## ज्ञात उपयोग

- वुडी ज़ुइल की Hunter Industries की टीम ने 2010 के दशक की शुरुआत में इस तरह काम करना शुरू किया और Agile 2014 सम्मेलन में एक अनुभव report में इसका वर्णन किया।
- रिमोट mob programming को Simon Harrer, Jochen Christ, और Martin Huber ने प्रलेखित किया, जिन्होंने Git के ज़रिए तेज़ handoffs के लिए open source mob.sh उपकरण भी बनाया।
- मारेत प्युहायार्वी और ल्यूलिन फ़ाल्को ने *Mob Programming Guidebook* लिखी, जो पहले sessions चलाने के लिए व्यापक रूप से उपयोग होती है।
- एमिली बाख की Samman तकनीकी coaching विधि अपने मुख्य शिक्षण प्रारूप के रूप में ensemble sessions उपयोग करती है।

## संबंधित पैटर्न

- [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/): दो-व्यक्ति संस्करण; mobbing इसे पूरी टीम तक बढ़ाता है।
- [कोड रिव्यू](../कोड-रिव्यू/): अतुल्यकालिक विकल्प जिसे mobbing बड़े पैमाने पर बदलता है।
- [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/): mobbing वह साझा ज्ञान बनाता है जो सामूहिक स्वामित्व को वास्तविक बनाता है।
- [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/): mobs में अक्सर testers, designers, और product लोग शामिल होते हैं, जो टीम के पूरे कौशल समूह का एक साथ अभ्यास करता है।
- [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/): एक mob एक की टीम-व्यापी WIP सीमा है।
- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): rotation timer और विराम समय-सारणी timeboxes हैं।
- [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/): छोटा, बार-बार का विचार एक mob को स्वस्थ रखता है।
- [हीरो डेवलपर](../हीरो-डेवलपर/): वह anti-pattern जिसे एक mob कोड के हर क्षेत्र को साझा करके घोलता है।

## संदर्भ और आगे पढ़ने के लिए

- Woody Zuill और Kevin Meadows, *Mob Programming: A Whole Team Approach*, Leanpub, 2016। <https://leanpub.com/mobprogramming>
- Woody Zuill, “Mob Programming: A Whole Team Approach”, Agile 2014 Conference Experience Reports, Agile Alliance, 2014।
- Simon Harrer, Jochen Christ, और Martin Huber, *Remote Mob Programming*, Leanpub। <https://www.remotemobprogramming.org/>
- Maaret Pyhäjärvi और Llewellyn Falco, *Mob Programming Guidebook*, Leanpub।
- Emily Bache, *Technical Agile Coaching with the Samman Method*, Leanpub, 2021।
- mob.sh, remote mob programming में तेज़ Git handoffs के लिए एक उपकरण। <https://mob.sh/>
- Wikipedia, “Mob programming”। <https://en.wikipedia.org/wiki/Mob_programming>
